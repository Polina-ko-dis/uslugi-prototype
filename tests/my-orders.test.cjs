const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../chain');

function app(storage = new Map(), search = '?hotel=1', now = 1800000000000) {
  const clock = {now}, timers = new Map(), events = new Map(); let serial = 0;
  class Clock extends Date {static now() {return clock.now;}}
  const context = vm.createContext({URL, URLSearchParams, Date: Clock, innerWidth: 1440,
    location: {search, href: 'http://example.test/chain/OrdersDesktop.html' + search},
    ChainVersion: {networkEnabled: true},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)},
    addEventListener(type, fn) {if (!events.has(type)) events.set(type, new Set()); events.get(type).add(fn);},
    removeEventListener(type, fn) {if (events.has(type)) events.get(type).delete(fn);},
    setTimeout(fn, delay) {const id = ++serial; timers.set(id, {fn, delay}); return id;},
    clearTimeout(id) {timers.delete(id);},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  }); context.window = context;
  for (const file of ['catalog.js', 'proto-logic.js', 'chain-landing.js', 'order-tracking.js', 'my-orders-compact.js', 'my-orders.js']) {
    if (fs.existsSync(path.join(root, file))) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  const page = new context.DCLogic({});
  function view() {return context.MyOrders.values(page, {accent: '#1B5EB2', accentText: '#FFFFFF', blockBg: '#FFFFFF', rBlock: '24px'}, 'Desktop');}
  function place(id) {context.CAT.cart.add(id); return context.CAT.cart.placeOrder(context.CAT.orderGroupOf(id));}
  function component(suffix = 'Desktop', props = {}) {
    const html = fs.readFileSync(path.join(root, 'Orders' + suffix + '.html'), 'utf8');
    const script = html.match(/<script type="text\/x-dc-logic"[^>]*>([\s\S]*?)<\/script>/)[1];
    const Component = vm.runInContext('(function () {' + script + ';return Component;})()', context);
    return new Component({accent: '#1B5EB2', ...props});
  }
  function dispatch(type, event = {}) {for (const fn of events.get(type) || []) fn(event);}
  return {context, clock, timers, storage, page, view, place, component, events, dispatch};
}

test('a single real order uses the existing receipt and demo data never opens it', () => {
  const a = app(); assert.equal(a.view().ordersHasOrder, false);
  a.context.CAT.cart.demoOrder(); assert.equal(a.view().ordersHasOrder, false);
  const order = a.place('caprese');
  assert.equal(a.view().ordersHasOrder, true);
  assert.equal(a.view().ordersLoginOn, false);
  assert.equal(a.view().ordersBackToServicesOn, true);
  assert.equal(a.context.OrderTracking.receiptOrder().no, order.no);
});

test('account receipt keeps the saved room-service order after an ordinary services checkout', () => {
  const a = app(); const food = a.place('caprese');
  a.context.OrderTracking.values(a.page, {isDone: true});
  a.clock.now += 6000; a.place('breakfast');
  assert.equal(a.context.OrderTracking.receiptOrder().no, food.no);
  assert.equal(a.context.OrderTracking.values(a.page, {isDone: true}).trackingStep, 1);
  assert.equal(app(a.storage, '?hotel=2').view().ordersLoginOn, true);
});

test('receipt heading identifies the order and restaurant; services use a separate status badge', () => {
  const a = app(); const order = a.place('caprese');
  function receipt() {
    const tracked = a.context.OrderTracking.values(a.page, {isDone: true, title: 'Заказ подтвержден'});
    return a.context.MyOrders.values(a.page, tracked, 'Desktop');
  }
  assert.ok(receipt().ordersReceiptTitle.includes(order.no));
  assert.ok(receipt().ordersReceiptTitle.includes(receipt().ordersReceiptRestaurant));
  assert.equal(receipt().ordersReceiptStatusOn, false);
  assert.equal(receipt().ordersReceiptRestaurant, a.context.CAT.restaurantById[order.restaurantId].name);
  a.clock.now += 15000;
  assert.ok(!receipt().ordersReceiptTitle.includes('Заказ доставлен'));
  const services = app(); services.place('breakfast');
  for (const title of ['Заказ ожидает оплаты', 'Подтверждаем бронирование', 'Заказ не оформлен']) {
    const values = services.context.MyOrders.values(services.page, {trackingOn: false, title}, 'Desktop');
    assert.equal(values.ordersReceiptStatusOn, true);
    assert.equal(values.ordersReceiptStatus, title);
  }
});

test('order history persists all checkouts newest first and stays isolated by hotel', () => {
  const a = app(); const first = a.place('caprese');
  a.clock.now += 1000; const second = a.place('breakfast');
  assert.deepEqual(Array.from(a.context.CAT.cart.orders(), order => order.no), [second.no, first.no]);
  assert.equal(app(a.storage).context.CAT.cart.orders().length, 2);
  assert.equal(app(a.storage, '?hotel=2').context.CAT.cart.orders().length, 0);
  a.storage.delete('uslugi-chain-proto-order-v1-hotel-1');
  const restored = app(a.storage);
  assert.equal(restored.view().ordersHasOrder, true);
});

test('only two or more visible orders get a shared surface and list heading', () => {
  const a = app(); const page = a.component();
  let values = page.renderVals();
  assert.equal(values.ordersMultipleOn, false);
  assert.equal(values.ordersListLabelledBy, null);
  a.place('caprese'); values = page.renderVals();
  assert.equal(values.ordersCards.length, 1);
  assert.equal(values.ordersMultipleOn, false);
  assert.equal(values.ordersListClass, 'my-orders-list');
  assert.equal(values.ordersListLabelledBy, null);
  a.clock.now += 1000; a.place('iced-coffee'); values = page.renderVals();
  assert.equal(values.ordersCards.length, 2);
  assert.equal(values.ordersMultipleOn, true);
  assert.equal(values.ordersListClass, 'my-orders-list my-orders-list--grouped');
  assert.equal(values.ordersListLabelledBy, 'orders-list-title');
  values.ordersOpenLogin(); values = page.renderVals();
  assert.equal(values.ordersMultipleOn, false);
  assert.equal(values.ordersCards.length, 0);
  const otherHotel = app(a.storage, '?hotel=2').component();
  assert.equal(otherHotel.renderVals().ordersMultipleOn, false);
  page.componentWillUnmount(); otherHotel.componentWillUnmount();
});

test('a delivered receipt compacts exactly one hour after delivery and cleans its deadline', () => {
  const a = app(); const order = a.place('caprese'); const page = a.component();
  a.clock.now += 14999;
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, false);
  a.clock.now += 1;
  let card = page.renderVals().ordersCards[0];
  assert.equal(card.ordersExpanded, true); assert.equal(card.ordersHeaderRatingOn, false);
  const [timerId, deadlineTimer] = Array.from(a.timers.entries()).find(([, timer]) => timer.delay === 3600000);
  a.clock.now += 3599999;
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, false);
  a.clock.now += 1;
  a.timers.delete(timerId); deadlineTimer.fn();
  assert.equal(page.state.ordersCompactTick, a.clock.now, 'the deadline refreshes an open page automatically');
  card = page.renderVals().ordersCards[0];
  assert.equal(card.ordersCompact, true); assert.equal(card.ordersExpanded, false);
  assert.equal(card.ordersHeaderRatingOn, true); assert.equal(card.ordersSavedRatingLabel, 'Заказ пока не оценён');
  assert.equal(card.ordersSavedRatingStars.filter(star => star.selected).length, 0);
  assert.deepEqual(Array.from(card.ordersCompactItems, item => item.name), ['Капрезе']);
  assert.ok(card.ordersCompactMeta.includes(order.no));
  page.componentWillUnmount(); assert.equal(a.timers.size, 0);
  for (const type of ['pagehide', 'pageshow', 'focus']) assert.equal(a.events.get(type).size, 0);
});

test('only departure after delivery compacts a receipt, with order and hotel isolation', () => {
  const a = app(); const first = a.place('caprese'); const page = a.component(); page.renderVals();
  a.clock.now += 10000; a.dispatch('pagehide');
  let restored = app(a.storage, '?hotel=1', a.clock.now + 6000); let nextPage = restored.component();
  assert.equal(nextPage.renderVals().ordersCards[0].ordersCompact, false, 'departure before delivery preserves the full receipt');
  restored.dispatch('pagehide');
  restored = app(a.storage, '?hotel=1', a.clock.now + 7000); nextPage = restored.component();
  assert.equal(nextPage.renderVals().ordersCards[0].ordersCompact, true);
  restored.place('tokyo:caprese');
  const cards = nextPage.renderVals().ordersCards;
  assert.equal(cards[0].ordersCompact, false); assert.equal(cards[1].ordersCompact, true);
  assert.equal(cards[1].orderNo, first.no);
  assert.equal(app(a.storage, '?hotel=2', a.clock.now + 7000).view().ordersHasOrder, false);
});

test('compact history keeps each receipt total and payment, including the selected order', () => {
  const a = app(); const first = a.place('caprese');
  a.clock.now += 1000; const second = a.place('iced-coffee');
  for (const [key, value] of a.storage) {
    if (!key.includes('proto-order')) continue;
    const saved = JSON.parse(value);
    for (const order of Array.isArray(saved) ? saved : [saved]) {
      if (order.no === second.no) order.payment = 'hotel';
    }
    a.storage.set(key, JSON.stringify(saved));
  }
  const restored = app(a.storage, '?hotel=1', a.clock.now + 3615000);
  const page = restored.component(); const cards = page.renderVals().ordersCards;
  assert.deepEqual(Array.from(cards, card => card.ordersCompact), [true, true]);
  assert.deepEqual(Array.from(cards, card => card.orderTotal), [restored.context.CAT.money(second.total), restored.context.CAT.money(first.total)]);
  assert.deepEqual(Array.from(cards, card => card.pillText), ['Оплата на месте', 'Оплачен онлайн']);
  page.componentWillUnmount();
});

test('compact headings use checkout date, time and the room saved on each receipt', () => {
  const a = app(new Map(), '?hotel=1', Date.parse('2026-12-22T21:05:00Z'));
  const deliveryKey = 'uslugi-chain-delivery-v1-hotel-1';
  a.storage.set(deliveryKey, JSON.stringify({fullName: 'Анна Петрова', room: '305'}));
  const first = a.place('caprese');
  a.clock.now += 60000;
  a.storage.set(deliveryKey, JSON.stringify({fullName: 'Анна Петрова', room: '410'}));
  const second = a.place('iced-coffee');
  a.clock.now += 3615000;
  const page = a.component(); const cards = page.renderVals().ordersCards;
  assert.deepEqual(Array.from(cards, card => card.ordersReceiptHeading), [
    '23 декабря 2026 в 00:06 • Комната 410', '23 декабря 2026 в 00:05 • Комната 305'
  ]);
  for (const [index, order] of [second, first].entries()) {
    assert.equal(cards[index].ordersCompactMeta, '№ ' + order.no + ' • ' + a.context.CAT.restaurantById[order.restaurantId].name + ' • ' + a.context.CAT.money(order.total));
    assert.ok(!cards[index].ordersReceiptTitle.includes(order.no));
    assert.equal(cards[index].ordersExpandedRestaurant, false);
  }
  page.componentWillUnmount();
});

test('responsive redirects, backgrounding and account forms do not count as departure', () => {
  const a = app(); a.place('caprese'); a.clock.now += 15000; const page = a.component(); page.renderVals();
  a.context.ChainVersion.redirecting = true; a.dispatch('pagehide'); a.context.ChainVersion.redirecting = false;
  a.dispatch('blur');
  assert.equal(app(a.storage, '?hotel=1', a.clock.now).component().renderVals().ordersCards[0].ordersCompact, false);
  page.renderVals().ordersOpenLogin(); page.renderVals(); assert.equal(a.timers.size, 0);
  page.renderVals().ordersReturnToOrder();
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, false);
  a.clock.now += 3600000; a.dispatch('focus');
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, true);
});

test('pagehide checks the actual delivery time and BFCache restoration refreshes compact state', () => {
  const a = app(); a.place('caprese'); const page = a.component(); page.renderVals();
  a.clock.now += 16000; a.dispatch('pagehide');
  a.dispatch('pageshow', {persisted: true});
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, true, 'delivery can finish between render and departure');
  const services = app(); services.place('breakfast'); services.clock.now += 7200000;
  assert.equal(services.component().renderVals().ordersCards[0].ordersCompact, false);
});

test('compact state still works locally if persistence is unavailable', () => {
  const a = app(); a.place('caprese'); a.clock.now += 15000; const page = a.component(); page.renderVals();
  a.context.localStorage.setItem = () => {throw Error('storage unavailable');};
  a.dispatch('pagehide'); a.dispatch('pageshow', {persisted: true});
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, true);
});

test('historical service cards cannot cancel the current room-service compact deadline', () => {
  const a = app(); a.place('breakfast'); a.clock.now += 1000; a.place('caprese');
  a.clock.now += 15000; const page = a.component(); const cards = page.renderVals().ordersCards;
  assert.equal(cards.length, 2);
  assert.equal(cards[0].ordersExpanded, true); assert.equal(cards[1].trackingOn, false);
  const deadlines = Array.from(a.timers.entries()).filter(([, timer]) => timer.delay === 3600000);
  assert.equal(deadlines.length, 1, 'the active delivery keeps a live deadline despite historical cards');
  const [id, timer] = deadlines[0]; a.clock.now += 3600000; a.timers.delete(id); timer.fn();
  assert.equal(page.state.ordersCompactTick, a.clock.now);
  assert.equal(page.renderVals().ordersCards[0].ordersCompact, true);
  page.componentWillUnmount(); assert.equal(a.timers.size, 0);
});

test('available legacy last/active orders migrate once without duplicate receipts', () => {
  const a = app();
  a.storage.set('uslugi-chain-delivery-v1-hotel-1', JSON.stringify({fullName: 'Анна Петрова', room: '305'}));
  const food = a.place('caprese');
  a.context.OrderTracking.values(a.page, {isDone: true});
  a.storage.set('uslugi-chain-guest-v1-hotel-1', JSON.stringify({fullName: 'Ирина Соколова', email: 'irina@example.test'}));
  a.clock.now += 1000; const service = a.place('breakfast');
  const legacy = JSON.parse(a.storage.get('uslugi-chain-proto-order-v1-hotel-1'));
  delete legacy.createdAt;
  a.storage.set('uslugi-chain-proto-order-v1-hotel-1', JSON.stringify(legacy));
  a.storage.delete('uslugi-chain-proto-orders-v1-hotel-1');
  const restored = app(a.storage);
  assert.deepEqual(Array.from(restored.context.CAT.cart.orders(), order => order.no), [service.no, food.no]);
  assert.equal(restored.context.CAT.cart.orders().length, 2);
  assert.equal(restored.view().ordersGuestDetails[0].value, 'Анна Петрова');
});

test('history cards have independent delivery clocks, feedback, IDs and cleanup', () => {
  const a = app(); const first = a.place('caprese');
  a.clock.now += 5000; const second = a.place('tokyo:caprese');
  const page = a.component(); let cards = page.renderVals().ordersCards;
  assert.equal(cards.length, 2);
  assert.deepEqual(Array.from(cards, card => card.orderNo), [second.no, first.no]);
  assert.deepEqual(Array.from(cards, card => card.trackingStep), [0, 1]);
  assert.notEqual(cards[0].ordersTitleId, cards[1].ordersTitleId);
  assert.notEqual(cards[0].ordersFeedbackInputId, cards[1].ordersFeedbackInputId);
  cards.forEach(card => card.setTrackingEl({isConnected: true}));
  assert.equal(a.timers.size, 2);
  a.clock.now += 10000; cards = page.renderVals().ordersCards;
  cards[1].ratingStars[4].pick(); cards = page.renderVals().ordersCards;
  assert.equal(cards[1].feedbackThanks, true); assert.equal(cards[0].feedbackThanks, false);
  assert.equal(a.context.OrderTracking.activeOrder().no, second.no);
  page.renderVals().ordersOpenLogin(); page.renderVals();
  assert.equal(a.timers.size, 0);
  page.renderVals().ordersReturnToOrder();
  page.renderVals().ordersCards[0].setTrackingEl({isConnected: true});
  page.componentWillUnmount(); assert.equal(a.timers.size, 0);
});

test('submitted rating remains visible as a read-only score after reload', () => {
  const a = app(); a.place('caprese'); a.clock.now += 15000;
  function view(instance) {
    return instance.context.MyOrders.values(instance.page, instance.context.OrderTracking.values(instance.page, {isDone: true}), 'Desktop');
  }
  view(a).ratingStars[3].pick();
  for (const instance of [a, app(a.storage, '?hotel=1', a.clock.now)]) {
    const saved = view(instance);
    assert.equal(saved.feedbackThanks, true);
    assert.equal(saved.ordersSavedRatingLabel, 'Ваша оценка: 4 из 5');
    assert.equal(saved.ordersSavedRatingStars.filter(star => star.selected).length, 4);
    assert.ok(saved.ordersSavedRatingStars.every(star => !star.pick));
  }
});

for (const rating of [1, 2, 3, 4, 5]) {
  test(`compact feedback: ${rating} stars require explicit submission and the correct comment rule`, () => {
    const a = app(); const order = a.place('caprese'); a.clock.now += 3615000;
    const page = a.component(); let card = page.renderVals().ordersCards[0];
    assert.equal(card.ordersRatingEditable, true);
    card.ordersOpenFeedback(); card = page.renderVals().ordersCards[0];
    assert.equal(card.ordersFeedbackOpen, true);
    card.ordersFeedbackStars[rating - 1].pick(); card = page.renderVals().ordersCards[0];
    assert.equal(card.feedbackThanks, false, 'selecting any score does not submit the popup');
    assert.equal(card.ordersFeedbackCommentRequired, rating <= 3 ? 'true' : 'false');
    if (rating <= 3) {
      assert.equal(card.ordersSubmitPopupFeedback(), false);
      card = page.renderVals().ordersCards[0];
      assert.equal(card.ordersFeedbackOpen, true); assert.ok(card.ordersPopupFeedbackError);
      card.ordersChangePopupComment({target: {value: '  Доставка опоздала  '}});
    } else if (rating === 4) {
      card.ordersChangePopupComment({target: {value: '  Спасибо, всё понравилось  '}});
    }
    card = page.renderVals().ordersCards[0];
    assert.equal(card.ordersSubmitPopupFeedback(), true);
    card = page.renderVals().ordersCards[0];
    assert.equal(card.ordersFeedbackOpen, false); assert.equal(card.ordersRatingEditable, false);
    assert.equal(card.feedbackRating, rating);
    const feedback = Array.from(a.storage.entries()).filter(([key]) => key.startsWith('uslugi-chain-order-feedback-v1:')).map(([, value]) => JSON.parse(value));
    assert.equal(feedback.length, 1); assert.equal(feedback[0].orderNo, order.no);
    assert.equal(feedback[0].comment, rating <= 3 ? 'Доставка опоздала' : rating === 4 ? 'Спасибо, всё понравилось' : '');
    const restored = app(a.storage, '?hotel=1', a.clock.now).component();
    assert.equal(restored.renderVals().ordersCards[0].feedbackRating, rating);
    assert.equal(restored.renderVals().ordersCards[0].ordersRatingEditable, false);
    page.componentWillUnmount(); restored.componentWillUnmount();
  });
}

test('compact feedback preserves the popup and draft when selection or saving fails', () => {
  const a = app(); a.place('caprese'); a.clock.now += 3615000;
  const page = a.component(); let card = page.renderVals().ordersCards[0];
  card.ordersOpenFeedback(); card = page.renderVals().ordersCards[0];
  assert.equal(card.ordersSubmitPopupFeedback(), false);
  card = page.renderVals().ordersCards[0]; assert.ok(card.ordersPopupFeedbackError);
  card.ordersFeedbackStars[3].pick();
  card = page.renderVals().ordersCards[0]; card.ordersChangePopupComment({target: {value: 'Комментарий к хорошей оценке'}});
  const save = a.context.localStorage.setItem;
  a.context.localStorage.setItem = () => {throw Error('storage unavailable');};
  assert.equal(page.renderVals().ordersCards[0].ordersSubmitPopupFeedback(), false);
  card = page.renderVals().ordersCards[0];
  assert.equal(card.ordersFeedbackOpen, true); assert.equal(card.feedbackThanks, false);
  assert.equal(card.ordersPopupFeedbackComment, 'Комментарий к хорошей оценке'); assert.ok(card.ordersPopupFeedbackError);
  a.context.localStorage.setItem = save;
  assert.equal(card.ordersSubmitPopupFeedback(), true);
  page.componentWillUnmount();
});

test('compact feedback dialogs and unsent drafts belong to their own receipt', () => {
  const a = app(); a.place('caprese'); a.clock.now += 1000; a.place('iced-coffee'); a.clock.now += 3615000;
  const page = a.component(); let cards = page.renderVals().ordersCards;
  assert.notEqual(cards[0].ordersFeedbackDialogId, cards[1].ordersFeedbackDialogId);
  cards[1].ordersOpenFeedback(); cards = page.renderVals().ordersCards;
  assert.equal(cards[0].ordersFeedbackOpen, false); assert.equal(cards[1].ordersFeedbackOpen, true);
  cards[1].ordersFeedbackStars[1].pick(); cards = page.renderVals().ordersCards;
  cards[1].ordersChangePopupComment({target: {value: 'Не хватило приборов'}});
  cards[1].ordersCancelPopupFeedback({preventDefault() {}});
  cards = page.renderVals().ordersCards; assert.equal(cards[1].ordersFeedbackOpen, false);
  cards[1].ordersOpenFeedback(); cards = page.renderVals().ordersCards;
  assert.equal(cards[1].ordersPopupFeedbackComment, 'Не хватило приборов');
  assert.equal(cards[1].ordersFeedbackStars[1].pressed, 'true');
  assert.equal(cards[1].ordersSubmitPopupFeedback(), true);
  cards = page.renderVals().ordersCards;
  assert.equal(cards[0].feedbackRating, 0); assert.equal(cards[1].feedbackRating, 2);
  cards[0].ordersOpenFeedback(); cards = page.renderVals().ordersCards;
  const dialog = {open: false, showModal() {this.open = true;}, close() {this.open = false;}, getBoundingClientRect() {return {left: 100, right: 500, top: 100, bottom: 500};}};
  cards[0].setOrdersFeedbackDialog(dialog); assert.equal(dialog.open, true);
  cards[0].ordersFeedbackBackdrop({target: dialog, currentTarget: dialog, clientX: 200, clientY: 200});
  assert.equal(dialog.open, true, 'clicks inside the dialog do not close it');
  cards[0].ordersFeedbackBackdrop({target: dialog, currentTarget: dialog, clientX: 20, clientY: 20});
  assert.equal(dialog.open, false);
  cards = page.renderVals().ordersCards; cards[0].ordersOpenFeedback();
  page.renderVals().ordersCards[0].setOrdersFeedbackDialog(dialog);
  page.componentWillUnmount(); assert.equal(dialog.open, false, 'unmount closes native dialogs');
});

test('a successfully submitted rating flies to its heading once and keeps focus accessible', () => {
  const a = app(); a.place('caprese'); a.clock.now += 15000;
  const page = a.component(); const animations = []; let focused = false;
  const card = {getBoundingClientRect: () => ({left: 20, top: 200})};
  const source = {isConnected: true, closest: () => card, querySelectorAll: () =>
    Array.from({length: 5}, (_, i) => ({getBoundingClientRect: () => ({left: 300 + i * 52, top: 550, width: 36, height: 36})}))};
  const target = {closest: () => card, focus() {focused = true;}, querySelectorAll: () =>
    Array.from({length: 5}, (_, i) => ({getBoundingClientRect: () => ({left: 680 + i * 22, top: 220, width: 20, height: 20}),
      animate(frames, options) {const motion = {cancel() {}}; animations.push({frames, options, motion}); return motion;}}))};
  let view = page.renderVals().ordersCards[0];
  view.setOrdersRatingStars(source); view.ratingStars[4].pick();
  view = page.renderVals().ordersCards[0];
  assert.equal(view.ratingOn, false); assert.equal(view.feedbackThanks, true);
  view.setOrdersSavedRating(target);
  assert.equal(focused, true); assert.equal(animations.length, 5);
  assert.match(animations[0].frames[0].transform, /translate\(-372px, 338px\) scale\(1.8\)/);
  view.setOrdersSavedRating(target); assert.equal(animations.length, 5, 'a render cannot replay the flight');
  const restored = app(a.storage, '?hotel=1', a.clock.now).component();
  restored.renderVals().ordersCards[0].setOrdersSavedRating(target);
  assert.equal(animations.length, 5, 'a saved review appears without replaying the animation');
  page.componentWillUnmount();
});

test('an unsent low rating stays in its form and reduced motion skips the flight', () => {
  const a = app(); a.place('caprese'); a.clock.now += 15000;
  const page = a.component(); let view = page.renderVals().ordersCards[0];
  view.ratingStars[1].pick(); view = page.renderVals().ordersCards[0];
  assert.equal(view.feedbackThanks, false); assert.equal(view.feedbackCommentOn, true);
  view.submitFeedback({preventDefault() {}}); view = page.renderVals().ordersCards[0];
  assert.equal(view.feedbackThanks, false); assert.ok(view.feedbackError);
  a.context.matchMedia = () => ({matches: true});
  view.setOrdersRatingStars({isConnected: true, closest: () => ({getBoundingClientRect: () => ({left: 0, top: 0})}),
    querySelectorAll: () => [{getBoundingClientRect: () => ({left: 0, top: 200, width: 36, height: 36})}]});
  view.onFeedbackComment({target: {value: 'Остывшая еда'}}); view.submitFeedback({preventDefault() {}});
  view = page.renderVals().ordersCards[0];
  view.setOrdersSavedRating({focus() {}, querySelectorAll() {throw Error('reduced motion must not animate');}});
  assert.equal(view.feedbackThanks, true); assert.equal(view.feedbackRating, 2);
});

test('no orders opens email/password login and registration can be switched without a modal', () => {
  const a = app(); let view = a.view();
  assert.equal(view.ordersLoginOn, true); assert.equal(view.ordersRegisterOn, false);
  assert.equal(view.ordersBackToServicesOn, true);
  assert.equal(view.ordersAuthTitle, 'Вход в личный кабинет');
  view.ordersToggleAuth(); view = a.view();
  assert.equal(view.ordersRegisterOn, true); assert.equal(view.ordersAuthTitle, 'Регистрация');
  view.ordersToggleAuth(); assert.equal(a.view().ordersRegisterOn, false);
});

test('login validates email/password, keeps draft and never stores credentials or fabricates success', () => {
  const a = app(); let view = a.view();
  assert.equal(view.ordersSubmit({preventDefault() {}}), false);
  view = a.view(); assert.ok(view.ordersErrors.email); assert.ok(view.ordersErrors.password);
  view.ordersChangeEmail({target: {value: 'guest@example.test'}});
  view.ordersChangePassword({target: {value: 'Example-password'}});
  view = a.view(); assert.equal(view.ordersSubmit({preventDefault() {}}), false);
  view = a.view(); assert.match(view.ordersAuthMessage, /не подключ/);
  assert.equal(view.ordersDraft.email, 'guest@example.test');
  assert.equal(view.ordersDraft.password, 'Example-password');
  assert.equal(view.ordersLoginOn, true);
  assert.equal([...a.storage.values()].some(v => v.includes('Example-password')), false);
});

test('registration validates name, surname, phone and required consent', () => {
  const a = app(); a.view().ordersToggleAuth();
  a.view().ordersSubmit({preventDefault() {}});
  const errors = a.view().ordersErrors;
  for (const key of ['firstName','lastName','phone','email','password','consent']) assert.ok(errors[key], key);
  assert.ok(!errors.news);
});

test('checkout snapshots the guest contacts for its own order and hotel', () => {
  const a = app();
  a.storage.set('uslugi-chain-delivery-v1-hotel-1', JSON.stringify({fullName: 'Анна Петрова', phone: '+7 999 000-00-01', room: '305', consent: true}));
  a.storage.set('uslugi-chain-guest-v1-hotel-1', JSON.stringify({fullName: 'Ирина Соколова', phone: '+7 999 000-00-02', email: 'irina@example.test', consent: true}));
  const food = a.place('caprese');
  assert.deepEqual(JSON.parse(JSON.stringify(food.guest)), {fullName: 'Анна Петрова', phone: '+7 999 000-00-01', room: '305'});
  const services = a.place('breakfast');
  assert.deepEqual(JSON.parse(JSON.stringify(services.guest)), {fullName: 'Ирина Соколова', phone: '+7 999 000-00-02', email: 'irina@example.test'});
  const other = app(a.storage, '?hotel=2');
  assert.notEqual(other.place('caprese').guest.fullName, food.guest.fullName);
});

test('guest details place the saved phone after email', () => {
  const a = app();
  a.storage.set('uslugi-chain-guest-v1-hotel-1', JSON.stringify({fullName: 'Анна Петрова', phone: '+7 999 000-00-01', email: 'anna@example.test'}));
  a.place('breakfast');
  assert.deepEqual(Array.from(a.view().ordersGuestDetails, field => [field.label, field.value]), [
    ['ФИО', 'Анна Петрова'], ['Электронная почта', 'anna@example.test'], ['Номер телефона', '+7 999 000-00-01']
  ]);
});

test('the legacy demo guest gains a fixture phone without inventing phone numbers for other guests', () => {
  const a = app();
  const demo = {guest: {fullName: 'Иван Иванович', email: 'ivanov_ivan@guest.mail'}};
  a.context.CAT.restoreOrderGuest(demo);
  assert.equal(demo.guest.phone, '+7 999 000-00-01');
  const actual = {guest: {fullName: 'Анна Петрова', email: 'anna@example.test'}};
  a.context.CAT.restoreOrderGuest(actual);
  assert.equal(actual.guest.phone, undefined);
  const withPhone = {guest: {fullName: 'Иван Иванович', email: 'ivanov_ivan@guest.mail', phone: '+7 999 000-00-02'}};
  a.context.CAT.restoreOrderGuest(withPhone);
  assert.equal(withPhone.guest.phone, '+7 999 000-00-02');
});

test('guest block reads the order snapshot after contact edits, clearing, and reload', () => {
  const a = app();
  const key = 'uslugi-chain-delivery-v1-hotel-1';
  a.storage.set(key, JSON.stringify({fullName: 'Анна Петрова', phone: '+7 999 000-00-01', room: '305', consent: true}));
  a.place('caprese'); a.context.OrderTracking.values(a.page, {isDone: true});
  a.storage.set(key, JSON.stringify({fullName: 'Другой гость', phone: '+7 999 000-00-02', room: '410', consent: true}));
  let view = a.view();
  assert.equal(view.ordersGuestOn, true);
  assert.deepEqual(Array.from(view.ordersGuestDetails, field => field.value), ['Анна Петрова', '+7 999 000-00-01', '305']);
  a.storage.delete(key);
  view = app(a.storage).view();
  assert.deepEqual(Array.from(view.ordersGuestDetails, field => field.value), ['Анна Петрова', '+7 999 000-00-01', '305']);
});

test('every prototype order carries guest data even when created directly by a demo flow', () => {
  const a = app();
  const order = a.place('caprese');
  assert.ok(order.guest && order.guest.fullName);
  assert.ok(a.context.CAT.cart.lastOrder().guest.fullName);
  assert.ok(a.view().ordersGuestDetails.length > 0);
});

test('older test receipts restore the established prototype guest without borrowing later checkout contacts', () => {
  const a = app(); const order = a.place('caprese');
  delete order.guest;
  a.storage.set('uslugi-chain-proto-order-v1-hotel-1', JSON.stringify(order));
  a.storage.set('uslugi-chain-active-order-v1:1', JSON.stringify(order));
  a.storage.set('uslugi-chain-delivery-v1-hotel-1', JSON.stringify({fullName: 'Другой гость', phone: '+7 999 000-00-02', room: '410'}));
  const restored = app(a.storage);
  assert.equal(restored.view().ordersGuestOn, true);
  assert.deepEqual(Array.from(restored.view().ordersGuestDetails, field => field.value), ['Иван Иванович', 'ivanov_ivan@guest.mail', '+7 999 000-00-01']);
  assert.equal(JSON.parse(a.storage.get('uslugi-chain-active-order-v1:1')).guest.fullName, 'Иван Иванович');
  assert.equal(restored.context.CAT.cart.lastOrder().guest.fullName, 'Иван Иванович');
  assert.equal(app().view().ordersGuestOn, false);
});

test('guest account actions open the correct form and return to the same live order', () => {
  const a = app();
  a.storage.set('uslugi-chain-guest-v1-hotel-1', JSON.stringify({fullName: 'Анна Петрова', phone: '+7 999 000-00-01', email: 'anna@example.test'}));
  a.place('breakfast');
  a.view().ordersOpenRegister();
  let view = a.view();
  assert.equal(view.ordersHasOrder, false); assert.equal(view.ordersLoginOn, true);
  assert.equal(view.ordersRegisterOn, true); assert.equal(view.ordersReturnToOrderOn, true);
  assert.equal(view.ordersBackToServicesOn, false);
  assert.equal(view.ordersDraft.email, 'anna@example.test'); assert.equal(view.ordersDraft.phone, '+7 999 000-00-01');
  view.ordersReturnToOrder(); view = a.view();
  assert.equal(view.ordersHasOrder, true); assert.equal(view.ordersLoginOn, false);
  let focused = false; view.setOrdersGuestRegister({focus() {focused = true;}});
  assert.equal(focused, true);
  view.ordersOpenLogin(); view = a.view();
  assert.equal(view.ordersRegisterOn, false); assert.equal(view.ordersLoginOn, true);
  view.ordersReturnToOrder();
  const food = a.place('caprese');
  a.context.OrderTracking.values(a.page, {isDone: true}, food).setTrackingEl({isConnected: true});
  assert.equal(a.timers.size, 1);
  a.view().ordersOpenLogin(); a.view(); assert.equal(a.timers.size, 0);
  a.clock.now += 6000; a.view().ordersReturnToOrder();
  assert.equal(a.context.OrderTracking.values(a.page, {isDone: true}).trackingStep, 1);
});

for (const suffix of ['', 'Tablet', 'Desktop']) test(`${suffix || 'Phone'}: account page renders the shared single receipt without a multi-order layout`, () => {
  const a = app();
  const html = fs.readFileSync(path.join(root, 'Orders' + suffix + '.html'), 'utf8');
  const script = html.match(/<script type="text\/x-dc-logic"[^>]*>([\s\S]*?)<\/script>/)[1];
  const Component = vm.runInContext('(function () {' + script + ';return Component;})()', a.context);
  const page = new Component({accent: '#1B5EB2'});
  assert.equal(page.renderVals().ordersAuthTitle, 'Вход в личный кабинет');
  assert.ok(!html.includes('href="#login"'));
  assert.ok(!html.includes('>Войти</a>'));
  assert.ok(html.includes('aria-label="Состав заказа"'));
  assert.ok(html.includes('<!-- order-tracking:start -->'));
  const original = fs.readFileSync(path.join(root, 'Success' + suffix + '.html'), 'utf8');
  const feedback = original.match(/<form class="order-rating__form"[\s\S]*?<\/form>/)[0];
  const normalized = html.replace(/\{\{receipt\./g, '{{').replaceAll('{{ordersFeedbackInputId}}', 'order-feedback-comment').replaceAll('{{ordersFeedbackErrorId}}', 'order-feedback-error');
  assert.ok(normalized.includes(feedback), 'the shared feedback comment form is retained');
  assert.ok(!html.includes('href="{{confirmationBackHref}}"'), 'the duplicate services action is removed from the receipt');
  assert.ok(html.includes('aria-labelledby="orders-guest-title"'), 'guest details exist on every device');
  assert.ok(html.indexOf('aria-labelledby="orders-guest-title"') < html.indexOf('id="orders-list-title"'), 'guest details are above the orders');
  assert.ok(!html.includes('aria-label="Заказчик"'), 'the hardcoded guest notice is replaced by real order contacts');
  assert.ok(!html.includes('Предыдущие заказы'));
  assert.ok(!html.includes('my-orders__grid'));
  const order = a.place('caprese');
  const values = page.renderVals();
  assert.equal(values.ordersHasOrder, true);
  assert.equal(values.orderNo, order.no);
  assert.equal(values.trackingOn, true);
  assert.equal(values.orderLines[0].name, 'Капрезе');
});
