const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..', 'chain');

function app(search = '?hotel=1', storage = new Map(), clock) {
  let currentUrl = new URL('http://example.test/chain/CartDesktop.html' + search);
  const context = {
    URL, URLSearchParams, location: {
      get href() {return currentUrl.href;},
      set href(value) {currentUrl = new URL(value, currentUrl);},
      get search() {return currentUrl.search;},
      get pathname() {return currentUrl.pathname;}
    },
    ChainVersion: {enabled: true, networkEnabled: true},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    addEventListener() {}, setTimeout() {}, clearTimeout() {},
    history: {replaceState(_state, _title, href) {context.location.href = href;}},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  };
  if (clock) context.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.value])); }
    static now() { return clock.value; }
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['catalog.js', 'proto-logic.js', 'chain-landing.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  const deliveryModule = path.join(root, 'cart-delivery.js');
  if (fs.existsSync(deliveryModule)) vm.runInContext(fs.readFileSync(deliveryModule, 'utf8'), context);
  const deliveryTimeModule = path.join(root, 'cart-delivery-time.js');
  if (fs.existsSync(deliveryTimeModule)) vm.runInContext(fs.readFileSync(deliveryTimeModule, 'utf8'), context);
  return context;
}

const plain = value => JSON.parse(JSON.stringify(value));

function deliveryEditor(state, suffix = 'Tablet', options) {
  const comp = {state: {}, setState(patch) {this.state = {...this.state, ...patch};}};
  return {comp, view: () => state.P.cartPageVals(comp, suffix, options)};
}

function fillDelivery(editor, overrides = {}) {
  const values = {room: '305А', fullName: 'Гость Тестовый Тестович', phone: '+7 (999) 000-00-01', email: 'guest@example.test', consent: true, ...overrides};
  if (!editor.view().deliveryEmailOn) editor.view().onDeliveryRoom({target: {value: values.room}});
  else editor.view().onDeliveryEmail({target: {value: values.email}});
  editor.view().onDeliveryName({target: {value: values.fullName}});
  editor.view().onDeliveryPhone({target: {value: values.phone}});
  editor.view().onDeliveryConsent({target: {checked: values.consent}});
}

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: payment choices keep the full total and persist independently by hotel and order group`, () => {
    const storage = new Map();
    const state = app('?hotel=1&cartGroup=services', storage);
    state.CAT.cart.add('breakfast');
    state.CAT.cart.add('caprese');
    const editor = deliveryEditor(state, suffix);
    const service = () => editor.view().groups.find(group => group.id === 'services');
    const food = () => editor.view().groups.find(group => group.id === 'room-service');
    const fullTotal = service().total;
    assert.equal(service().paymentMethod, 'paid');
    assert.equal(food().paymentMethod, 'paid');
    assert.equal(service().paymentChips[0].checked, 'true');
    service().paymentChips[1].pick();
    assert.equal(service().paymentMethod, 'hotel');
    assert.equal(service().total, fullTotal);
    assert.equal(food().paymentMethod, 'paid');
    assert.equal(service().amountDueNow, undefined, 'tax payment splitting is not in this release');
    const reloaded = deliveryEditor(app('?hotel=1&cartGroup=services', storage), suffix);
    assert.equal(reloaded.view().activeGroups[0].paymentMethod, 'hotel');
    assert.equal(reloaded.view().activeGroups[0].total, fullTotal);
    const otherHotel = app('?hotel=2', storage);
    otherHotel.CAT.cart.add('breakfast');
    assert.equal(deliveryEditor(otherHotel, suffix).view().activeGroups[0].paymentMethod, 'paid');
    let prevented = false;
    service().paymentChips[1].onKey({key: 'Home', preventDefault() {prevented = true;}});
    assert.equal(prevented, true);
    assert.equal(service().paymentMethod, 'paid');
    assert.equal(service().total, fullTotal);
  });
}

for (const kind of ['services', 'room-service']) {
  for (const payment of ['paid', 'hotel']) {
    test(`${kind}: checkout records ${payment} payment without subtracting taxes`, () => {
      const state = app('?hotel=1&cartGroup=' + kind);
      state.CAT.cart.add(kind === 'services' ? 'breakfast' : 'caprese');
      const expectedTotal = state.CAT.cart.total();
      const editor = deliveryEditor(state, 'Desktop', {checkout: true});
      const baseLabel = editor.view().activeGroups[0].bookLabel;
      if (payment === 'hotel') editor.view().activeGroups[0].paymentChips[1].pick();
      editor.view().activeGroups[0].book();
      assert.equal(editor.view().deliveryOpen, true);
      fillDelivery(editor);
      assert.equal(editor.view().saveDelivery(), true);
      assert.equal(state.CAT.cart.lastOrder(), null, 'saving details does not place the order');
      assert.equal(editor.view().activeGroups[0].bookLabel, payment === 'paid' ? 'Перейти к оплате' : baseLabel);
      editor.view().activeGroups[0].book();
      const order = state.CAT.cart.lastOrder();
      assert.equal(order.payment, payment);
      assert.equal(order.total, expectedTotal);
      assert.equal(order.taxTotal, undefined);
      assert.equal(order.onlineAmount, undefined);
      assert.equal(order.onSiteAmount, undefined);
      state.CAT.cart.add(kind === 'services' ? 'breakfast' : 'caprese');
      assert.equal(editor.view().activeGroups[0].paymentMethod, 'paid', 'a new order starts with online payment');
    });
  }
}

test('payment publication includes all cart layouts and excludes tax UI and tax calculations', () => {
  for (const page of ['Cart', 'CartTablet', 'CartDesktop', 'MainTablet', 'MainDesktop', 'RoomService']) {
    const html = fs.readFileSync(path.join(root, page + '.html'), 'utf8');
    assert.match(html, /aria-label="Способ оплаты"/);
    assert.doesNotMatch(html, /cart-taxes|showTaxPayment|amountDueNow|taxOnSite|Оплата налогов/);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'catalog.js'), 'utf8'), /includedTaxes|checkoutAmounts|taxTotal/);
});

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: other services switch from a guest prompt to saved details and a prefilled editor`, () => {
    const storage = new Map();
    const state = app('?hotel=1&cartGroup=services', storage);
    state.CAT.cart.add('breakfast');
    const editor = deliveryEditor(state, suffix);
    assert.equal(editor.view().needsGuestDetails, true);
    assert.equal(editor.view().hasGuestDetails, false);
    editor.view().openDelivery();
    assert.equal(editor.view().deliveryRoomOn, false);
    assert.equal(editor.view().deliveryEmailOn, true);
    assert.equal(editor.view().deliveryNameHelpOn, false);
    assert.equal(editor.view().deliverySubmitLabel, 'Сохранить');
    fillDelivery(editor, {fullName: ' Иванов  Иван ', email: ' guest@example.test '});
    assert.equal(editor.view().saveDelivery(), true);
    assert.equal(editor.view().showCart, true);
    assert.equal(editor.view().needsGuestDetails, false);
    assert.equal(editor.view().guestName, 'Иванов Иван');
    assert.equal(editor.view().guestConfirmationLabel, 'Подтверждение придёт на guest@example.test');
    assert.equal(state.CAT.cart.count(), 1);
    assert.equal(state.CAT.cart.lastOrder(), null);
    editor.view().openDelivery();
    assert.equal(editor.view().deliverySubmitLabel, 'Изменить');
    assert.equal(editor.view().deliveryDraft.fullName, 'Иванов Иван');
    assert.equal(editor.view().deliveryDraft.email, 'guest@example.test');
    assert.equal(editor.view().deliveryDraft.room, undefined);
    editor.view().onDeliveryEmail({target: {value: 'discard@example.test'}});
    editor.view().closeDelivery();
    editor.view().openDelivery();
    assert.equal(editor.view().deliveryDraft.email, 'guest@example.test');
    editor.view().onDeliveryEmail({target: {value: 'updated@example.test'}});
    assert.equal(editor.view().saveDelivery(), true);
    assert.equal(editor.view().guestConfirmationLabel, 'Подтверждение придёт на updated@example.test');
    assert.equal(deliveryEditor(app('?hotel=1&cartGroup=services', storage), suffix).view().guestName, 'Иванов Иван');
    assert.equal(deliveryEditor(app('?hotel=2&cartGroup=services', storage), suffix).view().hasGuestDetails, false);
    assert.equal(editor.view().hasDeliveryDetails, false, 'service details do not fill a restaurant room number');
  });
}

test('service guest validation requires email instead of room and preserves the draft on errors', () => {
  const state = app('?hotel=1&cartGroup=services');
  state.CAT.cart.add('breakfast');
  const editor = deliveryEditor(state);
  editor.view().openDelivery();
  assert.equal(editor.view().saveDelivery(), false);
  assert.deepEqual(Object.keys(editor.view().deliveryErrors).sort(), ['consent', 'email', 'fullName', 'phone']);
  fillDelivery(editor, {email: 'invalid'});
  assert.equal(editor.view().saveDelivery(), false);
  assert.equal(editor.view().deliveryDraft.email, 'invalid');
  assert.equal(editor.view().hasGuestDetails, false);
  assert.ok(editor.view().deliveryErrors.email);
  assert.equal(editor.view().deliveryOpen, true);
});

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: delivery popup replaces cart and closing discards only its draft`, () => {
    const state = app();
    state.CAT.cart.add('caprese');
    state.CAT.cart.add('breakfast');
    const editor = deliveryEditor(state, suffix);
    assert.equal(typeof editor.view().openDelivery, 'function');
    const href = state.location.href;
    editor.view().openDelivery();
    assert.equal(editor.view().deliveryOpen, true);
    assert.equal(editor.view().showCart, false);
    assert.equal(editor.view().cartDialogTitle, 'Данные заказчика');
    fillDelivery(editor);
    editor.view().closeDelivery();
    assert.equal(editor.view().deliveryOpen, false);
    assert.equal(editor.view().showCart, true);
    assert.equal(editor.view().hasDeliveryDetails, false);
    editor.view().openDelivery();
    assert.equal(editor.view().deliveryDraft.room, '');
    assert.equal(state.location.href, href);
    assert.equal(state.CAT.cart.count(), 2);
    assert.equal(state.CAT.cart.lastOrder(), null);
  });
}

test('delivery validation keeps invalid drafts open with field and consent errors', () => {
  const editor = deliveryEditor(app());
  assert.equal(typeof editor.view().openDelivery, 'function');
  editor.view().openDelivery();
  assert.equal(editor.view().saveDelivery({preventDefault() {}}), false);
  assert.deepEqual(Object.keys(editor.view().deliveryErrors).sort(), ['consent', 'fullName', 'phone', 'room']);
  fillDelivery(editor, {phone: '123', consent: false});
  assert.equal(editor.view().saveDelivery({preventDefault() {}}), false);
  assert.equal(editor.view().deliveryOpen, true);
  assert.equal(editor.view().deliveryDraft.room, '305А');
  assert.ok(editor.view().deliveryErrors.phone);
  assert.ok(editor.view().deliveryErrors.consent);
  assert.equal(editor.view().hasDeliveryDetails, false);
});

test('delivery save returns to cart, supports editing and persists separately for each hotel', () => {
  const storage = new Map();
  const state = app('?hotel=1', storage);
  const editor = deliveryEditor(state);
  assert.equal(typeof editor.view().openDelivery, 'function');
  editor.view().openDelivery();
  fillDelivery(editor, {room: ' 305А ', fullName: ' Гость  Тестовый Тестович '});
  assert.equal(editor.view().saveDelivery({preventDefault() {}}), true);
  assert.equal(editor.view().showCart, true);
  assert.equal(editor.view().hasDeliveryDetails, true);
  assert.equal(editor.view().deliveryRoomLabel, 'Доставка в номер 305А');
  assert.match(editor.view().deliveryContactLabel, /Гость Тестовый Тестович/);
  editor.view().openDelivery();
  assert.equal(editor.view().deliveryDraft.fullName, 'Гость Тестовый Тестович');
  editor.view().onDeliveryRoom({target: {value: '999'}});
  editor.view().closeDelivery();
  editor.view().openDelivery();
  assert.equal(editor.view().deliveryDraft.room, '305А');
  assert.equal(deliveryEditor(app('?hotel=1', storage), '').view().deliveryRoomLabel, 'Доставка в номер 305А');
  assert.equal(deliveryEditor(app('?hotel=2', storage)).view().hasDeliveryDetails, false);
});

test('failed delivery storage keeps the draft open and does not report saved details', () => {
  const state = app();
  const editor = deliveryEditor(state);
  assert.equal(typeof editor.view().openDelivery, 'function');
  editor.view().openDelivery();
  fillDelivery(editor);
  state.localStorage.setItem = () => {throw new Error('Storage unavailable');};
  assert.equal(editor.view().saveDelivery({preventDefault() {}}), false);
  assert.equal(editor.view().deliveryOpen, true);
  assert.equal(editor.view().hasDeliveryDetails, false);
  assert.equal(editor.view().deliveryDraft.room, '305А');
  assert.ok(editor.view().deliverySaveError);
});

test('delivery keyboard behavior focuses the room, contains Tab and returns focus on Escape', () => {
  const state = app();
  const editor = deliveryEditor(state);
  assert.equal(typeof editor.view().openDelivery, 'function');
  let roomFocus = 0, triggerFocus = 0, firstFocus = 0, lastFocus = 0;
  const first = {focus() {firstFocus++;}}, last = {focus() {lastFocus++;}};
  editor.view().openDelivery();
  editor.view().setDeliveryRoomEl({focus() {roomFocus++;}});
  assert.equal(roomFocus, 1);
  editor.view().setCartDialog({querySelectorAll() {return [first, last];}});
  state.document.activeElement = last;
  editor.view().onCartDialogKey({key: 'Tab', shiftKey: false, preventDefault() {}});
  assert.equal(firstFocus, 1);
  state.document.activeElement = first;
  editor.view().onCartDialogKey({key: 'Tab', shiftKey: true, preventDefault() {}});
  assert.equal(lastFocus, 1);
  editor.view().onCartDialogKey({key: 'Escape', preventDefault() {}, stopPropagation() {}});
  assert.equal(editor.view().showCart, true);
  editor.view().setDeliveryTrigger({focus() {triggerFocus++;}});
  assert.equal(triggerFocus, 1);
});

test('inline delivery editor leaves Tab navigation to the page and still closes with Escape', () => {
  const state = app();
  const editor = deliveryEditor(state);
  const view = () => state.P.cartPageVals(editor.comp, 'Desktop', {inline: true});
  view().openDelivery();
  const first = {focus() {}}, last = {focus() {}};
  view().setCartDialog({querySelectorAll() {return [first, last];}});
  state.document.activeElement = last;
  let prevented = false;
  view().onCartDialogKey({key: 'Tab', preventDefault() {prevented = true;}});
  assert.equal(prevented, false);
  view().onCartDialogKey({key: 'Escape', preventDefault() {}, stopPropagation() {}});
  assert.equal(view().showCart, true);
});

for (const suffix of ['Tablet', 'Desktop']) {
  for (const kind of ['room-service', 'services']) {
    test(`${suffix}: sidebar ${kind} saves details before a separate payment action`, () => {
      const state = app('?hotel=1&cartGroup=' + kind);
      state.CAT.cart.add('caprese');
      state.CAT.cart.add('breakfast');
      const editor = deliveryEditor(state, suffix, {checkout: true});
      editor.view().activeGroups[0].book();
      assert.equal(editor.view().deliveryOpen, true);
      assert.equal(editor.view().showCart, true);
      assert.equal(editor.view().cartDialogTitle, 'Корзина');
      assert.equal(state.CAT.cart.lastOrder(), null);
      assert.equal(state.CAT.cart.count(), 2);
      assert.equal(editor.view().saveDelivery({preventDefault() {}}), false);
      assert.equal(editor.view().deliveryOpen, true);
      assert.equal(state.CAT.cart.lastOrder(), null);
      fillDelivery(editor);
      assert.equal(editor.view().saveDelivery({preventDefault() {}}), true);
      assert.equal(editor.view().deliveryOpen, false);
      assert.equal(state.CAT.cart.lastOrder(), null, 'saving details does not place the order');
      assert.equal(state.CAT.cart.count(), 2);
      assert.equal(kind === 'services' ? editor.view().hasGuestDetails : editor.view().hasDeliveryDetails, true);
      assert.equal(editor.view().activeGroups[0].bookLabel, 'Перейти к оплате');
      assert.equal(editor.view().groups.find(group => group.id !== kind).bookLabel,
        kind === 'services' ? 'Заказать в номер' : 'Забронировать услуги');
      assert.match(state.location.href, /CartDesktop\.html/, 'saving keeps the current page');
      editor.view().activeGroups[0].book();
      assert.equal(editor.view().deliveryOpen, false, 'payment does not reopen saved details');
      assert.equal(state.CAT.cart.lastOrder().group, kind);
      assert.equal(state.CAT.cart.countOf(kind === 'services' ? 'caprese' : 'breakfast'), 1);
      assert.equal(state.CAT.cart.count(), 1);
      assert.match(state.location.href, new RegExp('Success' + suffix + '\\.html'));
    });
  }
}

test('sidebar details can be edited or cancelled without submitting the order', () => {
  const state = app();
  state.CAT.cart.add('caprese');
  const editor = deliveryEditor(state, 'Desktop', {checkout: true});
  editor.view().activeGroups[0].book();
  fillDelivery(editor);
  editor.view().closeDelivery();
  assert.equal(editor.view().hasDeliveryDetails, false);
  editor.view().activeGroups[0].book();
  assert.equal(editor.view().deliveryDraft.room, '');
  fillDelivery(editor);
  assert.equal(editor.view().saveDelivery(), true);
  assert.equal(editor.view().activeGroups[0].bookLabel, 'Перейти к оплате');
  editor.view().openDelivery();
  assert.equal(editor.view().deliveryDraft.room, '305А', 'pencil opens the saved values');
  assert.equal(editor.comp.state.deliveryCheckoutGroup, 'room-service');
  editor.view().onDeliveryRoom({target: {value: '999'}});
  editor.view().closeDelivery();
  assert.equal(editor.view().deliveryOpen, false);
  assert.equal(state.CAT.cart.lastOrder(), null);
  assert.equal(state.CAT.cart.count(), 1);
  editor.view().openDelivery();
  assert.equal(editor.view().deliveryDraft.room, '305А');
  editor.view().onDeliveryRoom({target: {value: '505'}});
  assert.equal(editor.view().saveDelivery(), true);
  assert.equal(editor.view().deliveryRoomLabel, 'Доставка в номер 505');
  assert.equal(state.CAT.cart.lastOrder(), null);
  assert.equal(editor.view().activeGroups[0].bookLabel, 'Перейти к оплате');
});

test('sidebar checkout cannot place an order when details fail to save', () => {
  const state = app();
  state.CAT.cart.add('caprese');
  const editor = deliveryEditor(state, 'Desktop', {checkout: true});
  editor.view().activeGroups[0].book();
  fillDelivery(editor);
  state.localStorage.setItem = () => {throw new Error('Storage unavailable');};
  assert.equal(editor.view().saveDelivery(), false);
  assert.equal(editor.view().deliveryOpen, true);
  assert.equal(editor.view().deliveryDraft.room, '305А');
  assert.ok(editor.view().deliverySaveError);
  assert.equal(state.CAT.cart.lastOrder(), null);
  assert.equal(state.CAT.cart.count(), 1);
});

test('sidebar checkout rechecks the captured group if its items disappear while editing', () => {
  const state = app();
  state.CAT.cart.add('caprese');
  state.CAT.cart.add('breakfast');
  const editor = deliveryEditor(state, 'Desktop', {checkout: true});
  editor.view().activeGroups[0].book();
  fillDelivery(editor);
  editor.view().groups[0].items[0].remove();
  assert.equal(editor.view().saveDelivery(), false);
  assert.ok(editor.view().deliverySaveError);
  assert.equal(editor.view().deliveryOpen, true);
  assert.equal(state.CAT.cart.lastOrder(), null);
  assert.equal(state.CAT.cart.countOf('breakfast'), 1);
});

test('sidebar checkout opens a native modal and contains keyboard focus until cancelled', () => {
  const state = app();
  state.CAT.cart.add('caprese');
  const editor = deliveryEditor(state, 'Desktop', {checkout: true});
  editor.view().activeGroups[0].book();
  let shown = 0, closed = 0, firstFocused = 0;
  const first = {focus() {firstFocused++;}}, last = {focus() {}};
  const dialog = {open: false, showModal() {shown++; this.open = true;}, close() {closed++; this.open = false;},
    querySelectorAll() {return [first, last];}};
  editor.view().setCartDialog(dialog);
  assert.equal(shown, 1);
  state.document.activeElement = last;
  editor.view().onCartDialogKey({key: 'Tab', preventDefault() {}});
  assert.equal(firstFocused, 1);
  editor.view().onCartDialogKey({key: 'Escape', preventDefault() {}, stopPropagation() {}});
  assert.equal(closed, 1);
  assert.equal(editor.view().deliveryOpen, false);
  assert.equal(state.CAT.cart.lastOrder(), null);
});

test('service-page cart badges count restaurant dishes and omit mixed checkout totals', () => {
  for (const name of ['Service', 'ServiceTablet', 'ServiceDesktop']) {
    const state = app('?hotel=1&s=breakfast');
    const html = fs.readFileSync(path.join(root, `${name}.html`), 'utf8');
    const match = Array.from(html.matchAll(/<script type="text\/x-dc-logic" data-dc="([^"]+)" data-props='([^']+)'>([\s\S]*?)<\/script>/g))
      .find(script => script[1] === name);
    const props = Object.fromEntries(Object.entries(JSON.parse(match[2])).map(([key, value]) => [key, value.default]));
    const Component = vm.runInContext(`(function(){${match[3]};return Component;})()`, state);
    const page = new Component(props);
    state.CAT.cart.add('cappuccino');
    state.CAT.cart.add('evening-moscow:cappuccino');
    const view = page.renderVals();
    assert.equal(view.hasCart, true);
    assert.equal(view.cartCount, 2);
    assert.equal(view.cartShowTotal, false);
    assert.equal(view.cartAria, 'Корзина: 2 услуги');
  }
});

for (const name of ['Cart', 'CartTablet', 'CartDesktop', 'Success', 'SuccessTablet', 'SuccessDesktop']) {
  test(`${name}: first visit renders with default prototype settings`, () => {
    const state = app();
    const html = fs.readFileSync(path.join(root, `${name}.html`), 'utf8');
    const match = Array.from(html.matchAll(/<script type="text\/x-dc-logic" data-dc="([^"]+)" data-props='([^']+)'>([\s\S]*?)<\/script>/g))
      .find(script => script[1] === name);
    assert.ok(match, 'actual page component exists');
    const props = Object.fromEntries(Object.entries(JSON.parse(match[2])).map(([key, value]) => [key, value.default]));
    const Component = vm.runInContext(`(function(){${match[3]};return Component;})()`, state);
    const page = new Component(props);
    const values = page.renderVals();
    assert.equal(values.popularCollectionOn, false);
    assert.equal(values.roomServiceMode, '1');
    assert.ok(values.popularCollectionTrack.includes('#C9C9CE'));
  });
}

test('cart separates actual room-service dishes first and computes independent totals', () => {
  const state = app();
  state.CAT.cart.add('breakfast', '09:30', 2);
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('caprese');
  state.CAT.cart.add('bike', '15:00', 3);
  state.CAT.cart.add('banya-wood');
  const view = state.P.cartPageVals({}, 'Desktop');
  assert.deepEqual(Array.from(view.groups || [], group => group.id), ['room-service', 'services']);
  assert.equal(view.groups[0].total, '1 090 ₽');
  assert.equal(view.groups[0].items.length, 2);
  assert.equal(view.groups[0].countLabel, '3 позиции');
  assert.equal(view.groups[1].total, '3 900 ₽ + запрос');
  assert.equal(view.groups[1].items.length, 3);
  assert.equal(view.count, 6);
});

test('restaurant cart tabs keep duplicate dishes in separate orders and use delivery details for each', () => {
  const state = app('?hotel=1&restaurant=evening-moscow');
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('evening-moscow:cappuccino');
  state.CAT.cart.add('evening-moscow:cappuccino');
  state.CAT.cart.add('tokyo:cappuccino');
  state.CAT.cart.add('bike');
  const editor = deliveryEditor(state);
  let view = editor.view();
  assert.deepEqual(Array.from(view.groups, group => group.id), ['room-service', 'room-service-evening-moscow', 'room-service-tokyo', 'services']);
  assert.deepEqual(Array.from(view.cartTabs, tab => tab.title), ['Лобби-бар', 'Ресторан «Вечерняя Москва»', 'Суши-бар «Токио»', 'Другие услуги']);
  assert.deepEqual(Array.from(view.groups, group => group.total), ['250 ₽', '500 ₽', '250 ₽', '500 ₽']);
  assert.equal(view.activeGroups[0].id, 'room-service-evening-moscow');
  assert.equal(view.isRoomService, true);
  assert.equal(view.showGuest, false);
  assert.match(view.activeGroups[0].subtitle, /Вечерняя Москва/);
  view.cartTabs[2].pick();
  view = editor.view();
  assert.equal(view.activeGroups[0].id, 'room-service-tokyo');
  assert.equal(view.isRoomService, true);
  view.cartTabs[3].pick();
  assert.equal(editor.view().isRoomService, false);
  assert.equal(editor.view().showGuest, true);
});

test('restaurant checkout submits only its own dishes and confirmation identifies their restaurant', () => {
  const storage = new Map();
  const state = app('?hotel=1&city=moscow', storage);
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('evening-moscow:cappuccino');
  state.CAT.cart.add('evening-moscow:cappuccino');
  state.CAT.cart.add('bike');
  const group = state.P.cartPageVals({}, 'Desktop').groups.find(group => group.id === 'room-service-evening-moscow');
  assert.ok(group, 'restaurant order must be available');
  group.book();
  const order = state.CAT.cart.lastOrder();
  assert.equal(order.group, 'room-service-evening-moscow');
  assert.equal(order.restaurantId, 'evening-moscow');
  assert.equal(order.total, 500);
  assert.deepEqual(Array.from(order.lines, line => line.id), ['evening-moscow:cappuccino']);
  assert.deepEqual(Array.from(state.CAT.cart.lines(), line => line.id), ['cappuccino', 'bike']);
  const restored = app('?hotel=1', storage);
  assert.equal(restored.CAT.cart.count(), 2);
  assert.deepEqual(Array.from(restored.P.successVals({}, 'Desktop').orderLines[0].properties), ['Ресторан «Вечерняя Москва»', '1 шт.', 'Когда принести: По готовности']);
  assert.equal(restored.P.successVals({}, 'Desktop').hasRemainingCart, true);
  assert.equal(state.CAT.cart.placeOrder('room-service-missing'), null);
});

test('legacy saved dishes remain Lobby Bar items and a single restaurant retains the existing cart label', () => {
  const storage = new Map([['uslugi-chain-proto-cart-v1-hotel-1', JSON.stringify([{key:'cappuccino||1', id:'cappuccino', time:'', qty:1, count:2}])]]);
  const state = app('?hotel=1', storage);
  const view = state.P.cartPageVals({}, 'Tablet');
  assert.equal(view.activeGroups[0].id, 'room-service');
  assert.equal(view.activeGroups[0].title, 'Заказ в номер');
  assert.equal(view.activeGroups[0].total, '500 ₽');
  assert.match(view.activeGroups[0].subtitle, /Лобби-бар/);
  assert.equal(state.CAT.byId.cappuccino.restaurantId, 'lobby-bar');
});

for (const suffix of ['Tablet', 'Desktop']) {
  test(`${suffix}: restaurant checkout validates delivery details without submitting other restaurants`, () => {
    const state = app('?hotel=1&restaurant=tokyo');
    state.CAT.cart.add('cappuccino');
    state.CAT.cart.add('tokyo:cappuccino');
    const editor = deliveryEditor(state, suffix, {checkout: true});
    editor.view().activeGroups[0].book();
    assert.equal(editor.comp.state.deliveryCheckoutGroup, 'room-service-tokyo');
    assert.equal(editor.view().saveDelivery({preventDefault() {}}), false);
    assert.equal(state.CAT.cart.count(), 2);
    fillDelivery(editor);
    assert.equal(editor.view().saveDelivery({preventDefault() {}}), true);
    assert.equal(state.CAT.cart.lastOrder(), null);
    assert.equal(state.CAT.cart.count(), 2);
    assert.equal(editor.view().activeGroups[0].bookLabel, 'Перейти к оплате');
    editor.view().activeGroups[0].book();
    assert.equal(state.CAT.cart.lastOrder().restaurantId, 'tokyo');
    assert.equal(state.CAT.cart.countOf('cappuccino'), 1);
    assert.equal(state.CAT.cart.countOf('tokyo:cappuccino'), 0);
  });
}

for (const suffix of ['', 'Tablet', 'Desktop']) {
  for (const kind of ['room-service', 'services']) {
    test(`${suffix || 'Phone'}: ${kind} checkout preserves the other group and hotel context`, () => {
      const storage = new Map();
      const state = app('?hotel=1&city=moscow', storage);
      state.CAT.cart.add('bike', '15:00', 3);
      state.CAT.cart.add('cappuccino');
      state.CAT.cart.add('cappuccino');
      const values = state.P.cartPageVals({}, suffix);
      const group = (values.groups || []).find(item => item.id === kind);
      assert.ok(group, 'selected cart group must be available');
      group.book();
      const order = state.CAT.cart.lastOrder();
      assert.equal(order.group, kind);
      assert.deepEqual(Array.from(order.lines, line => line.id), kind === 'room-service' ? ['cappuccino'] : ['bike']);
      assert.equal(order.total, kind === 'room-service' ? 500 : 1500);
      assert.equal(order.quote, false);
      const remaining = kind === 'room-service' ? 'bike' : 'cappuccino';
      assert.deepEqual(Array.from(state.CAT.cart.lines(), line => line.id), [remaining]);
      const restored = app('?hotel=1', storage);
      assert.deepEqual(plain(restored.CAT.cart.lines()), plain(state.CAT.cart.lines()));
      assert.equal(app('?hotel=2', storage).CAT.cart.count(), 0);
      const url = new URL(state.location.href);
      assert.equal(url.pathname, `/chain/Success${suffix}.html`);
      assert.equal(url.searchParams.get('hotel'), '1');
      assert.equal(url.searchParams.get('city'), 'moscow');
      const success = state.P.successVals({}, suffix);
      assert.equal(success.orderLines.length, 1);
      assert.equal(success.orderTotal, kind === 'room-service' ? '500 ₽' : '1 500 ₽');
      assert.equal(success.hasRemainingCart, true);
      assert.equal(success.remainingCartHref, `Cart${suffix}.html?hotel=1&city=moscow`);
    });
  }
}

test('quoted and free services do not affect the food order total or quote status', () => {
  const state = app();
  state.CAT.cart.add('caprese');
  state.CAT.cart.add('pet-bed');
  state.CAT.cart.add('banya-wood');
  const foodOrder = state.CAT.cart.placeOrder('room-service');
  assert.equal(foodOrder.total, 590);
  assert.equal(foodOrder.quote, false);
  const services = state.P.cartPageVals({}, '').groups;
  assert.equal(services.length, 1);
  assert.equal(services[0].total, '0 ₽ + запрос');
  const serviceOrder = state.CAT.cart.placeOrder('services');
  assert.equal(serviceOrder.total, 0);
  assert.equal(serviceOrder.quote, true);
  assert.deepEqual(Array.from(serviceOrder.lines, line => line.id), ['pet-bed', 'banya-wood']);
  assert.equal(state.P.cartPageVals({}, '').empty, true);
  assert.equal(state.P.successVals({}, '').hasRemainingCart, false);
});

test('removing the final food item hides its group and a stale checkout cannot overwrite an order', () => {
  const state = app();
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('bike');
  const view = state.P.cartPageVals({}, '');
  const food = (view.groups || [])[0];
  assert.ok(food, 'food block exists');
  food.items[0].remove();
  assert.deepEqual(Array.from(state.P.cartPageVals({}, '').groups, group => group.id), ['services']);
  const href = state.location.href;
  food.book();
  assert.equal(state.location.href, href);
  assert.equal(state.CAT.cart.lastOrder(), null);
  assert.equal(state.CAT.cart.countOf('bike'), 1);
  state.P.cartPageVals({}, '').groups[0].book();
  const order = plain(state.CAT.cart.lastOrder());
  food.book();
  assert.deepEqual(plain(state.CAT.cart.lastOrder()), order);
  assert.equal(state.P.cartPageVals({}, '').groups.length, 0);
});

test('an unknown checkout group cannot submit or erase the basket', () => {
  const state = app();
  state.CAT.cart.add('cappuccino');
  assert.equal(state.CAT.cart.placeOrder('unknown'), null);
  assert.equal(state.CAT.cart.count(), 1);
  assert.equal(state.CAT.cart.lastOrder(), null);
});

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: cart shows tabs only when both order types are present`, () => {
    for (const [id, groupId, title] of [
      ['caprese', 'room-service', 'Заказ в номер'], ['breakfast', 'services', 'Другие услуги']
    ]) {
      const state = app('?hotel=1&cartGroup=services');
      const editor = deliveryEditor(state, suffix);
      assert.equal(editor.view().showCartTabs, false, 'empty cart has no tabs');
      state.CAT.cart.add(id);
      state.CAT.cart.add(id);
      const single = editor.view();
      assert.equal(single.showCartTabs, false, 'multiple items of one type still have no tabs');
      assert.equal(single.cartTabs.length, 0);
      assert.equal(single.activeGroups[0].id, groupId);
      assert.equal(single.cartPanelRole, 'region');
      assert.equal(single.cartPanelLabel, title);
      assert.equal(single.cartPanelLabelledBy, null, 'no reference to a hidden tab');
      state.CAT.cart.add(id === 'caprese' ? 'breakfast' : 'caprese');
      const mixed = editor.view();
      assert.equal(mixed.showCartTabs, true);
      assert.equal(mixed.cartTabs.length, 2);
      assert.equal(mixed.cartPanelRole, 'tabpanel');
      assert.equal(mixed.cartPanelLabelledBy, mixed.activeGroups[0].tabId);
    }
  });
  test(`${suffix || 'Phone'}: tabs show one order at a time and preserve selection on reload`, () => {
    const storage = new Map();
    const state = app('?hotel=1&city=moscow', storage);
    const page = {state: {}, setState(patch) {Object.assign(this.state, patch);}};
    state.CAT.cart.add('breakfast');
    state.CAT.cart.add('caprese');
    let view = state.P.cartPageVals(page, suffix);
    assert.deepEqual(Array.from(view.activeGroups || [], group => group.id), ['room-service']);
    assert.deepEqual(Array.from(view.cartTabs, tab => tab.selected), ['true', 'false']);
    view.cartTabs[1].pick();
    view = state.P.cartPageVals(page, suffix);
    assert.deepEqual(Array.from(view.activeGroups, group => group.id), ['services']);
    assert.equal(view.activeGroups[0].total, '1 200 ₽');
    assert.equal(new URL(state.location.href).searchParams.get('cartGroup'), 'services');
    assert.equal(new URL(state.location.href).searchParams.get('hotel'), '1');
    const restored = app(new URL(state.location.href).search, storage);
    assert.equal(restored.P.cartPageVals({}, suffix).activeGroups[0].id, 'services');
    view.activeGroups[0].book();
    assert.deepEqual(Array.from(state.CAT.cart.lastOrder().lines, line => line.id), ['breakfast']);
    assert.equal(state.CAT.cart.countOf('caprese'), 1);
  });
}

function tabStrip(widths, viewport) {
  let left = 20;
  const items = widths.map(width => { const item = {left, width}; left += width + 8; return item; });
  return {items, viewport, max: Math.max(0, left - 8 + 20 - viewport)};
}

function partialTabs(strip, scroll) {
  return strip.items.map(item => {
    const visible = Math.max(0, Math.min(item.left + item.width, scroll + strip.viewport) - Math.max(item.left, scroll));
    return {visible, width: item.width};
  }).filter(item => item.visible > 0.01 && item.visible < item.width - 0.01);
}

test('cart pills reveal at least ten percent instead of a thin sliver at the viewport edge', () => {
  const state = app();
  const strip = tabStrip([125.15625, 270.375, 151.859375], 440);
  assert.ok(partialTabs(strip, 0)[0].visible / 151.859375 < 0.1, 'reproduces the tablet sliver');
  assert.equal(typeof state.P.cartTabScrollTarget, 'function');
  const scroll = state.P.cartTabScrollTarget(strip.viewport, strip.items, 0, strip.max);
  const clipped = partialTabs(strip, scroll);
  assert.ok(clipped.length > 0);
  assert.ok(clipped.every(item => item.visible / item.width >= 0.1));
  assert.ok(strip.items.slice(0, 2).every(item => item.left >= scroll && item.left + item.width <= scroll + strip.viewport), 'both preceding labels remain fully visible');
});

test('cart pill peek survives viewport changes and arbitrary settled scroll positions', () => {
  const state = app();
  assert.equal(typeof state.P.cartTabScrollTarget, 'function');
  for (const widths of [[152, 152], [125.15625, 270.375, 151.859375], [125, 270, 194, 225, 182, 152]]) {
    for (const viewport of [320, 336, 343.6, 390, 440, 480, 600]) {
      const strip = tabStrip(widths, viewport);
      for (let initial = 0; initial <= strip.max + 12; initial += 13) {
        const scroll = state.P.cartTabScrollTarget(viewport, strip.items, Math.min(initial, strip.max), strip.max);
        assert.ok(scroll >= 0 && scroll <= strip.max);
        const clipped = partialTabs(strip, scroll);
        const hidden = strip.items.some(item => item.left + item.width <= scroll || item.left >= scroll + viewport);
        assert.ok(!hidden || clipped.length > 0, 'hidden groups retain a visible overflow cue');
        assert.ok(clipped.every(item => item.visible / item.width >= 0.1), `viewport ${viewport}, scroll ${scroll}`);
      }
    }
  }
});

test('cart pills keep their scroll position when all groups or a sufficient peek are visible', () => {
  const state = app();
  assert.equal(typeof state.P.cartTabScrollTarget, 'function');
  for (const [widths, viewport, initial] of [[[152, 152], 440, 0], [[125, 270, 152], 390, 0], [[125, 270, 152], 440, 30]]) {
    const strip = tabStrip(widths, viewport);
    assert.equal(state.P.cartTabScrollTarget(viewport, strip.items, initial, strip.max), initial);
  }
});

test('cart tabs support arrow keys, Home and End and restore focus after changing the order', () => {
  const state = app();
  const page = {state: {}, setState(patch) {Object.assign(this.state, patch);}};
  state.CAT.cart.add('breakfast');
  state.CAT.cart.add('caprese');
  const view = () => state.P.cartPageVals(page, '');
  assert.ok(view().cartTabs, 'cart tabs must be available');
  for (const [current, key, expected] of [
    [0, 'ArrowRight', 1], [1, 'ArrowRight', 0], [0, 'ArrowLeft', 1], [1, 'Home', 0], [0, 'End', 1]
  ]) {
    let prevented = false;
    view().cartTabs[current].onKey({key, preventDefault() {prevented = true;}});
    assert.equal(prevented, true);
    const next = view();
    assert.equal(next.cartTabs[expected].selected, 'true');
    assert.deepEqual(Array.from(next.cartTabs, tab => tab.tabIndex), expected === 0 ? [0, -1] : [-1, 0]);
    let focused = false;
    next.cartTabs[expected].setEl({focus() {focused = true;}});
    assert.equal(focused, true);
  }
});

test('removing the selected tab switches to the remaining order and the empty basket has no tabs', () => {
  const state = app('?hotel=1&cartGroup=services');
  const page = {state: {}, setState(patch) {Object.assign(this.state, patch);}};
  state.CAT.cart.add('caprese');
  state.CAT.cart.add('breakfast');
  let view = state.P.cartPageVals(page, '');
  assert.equal(view.activeGroups?.[0]?.id, 'services');
  view.activeGroups[0].items[0].remove();
  view = state.P.cartPageVals(page, '');
  assert.equal(view.showCartTabs, false);
  assert.equal(view.cartTabs.length, 0);
  assert.equal(view.activeGroups[0].id, 'room-service');
  assert.equal(view.cartPanelRole, 'region');
  assert.equal(view.cartPanelLabelledBy, null);
  view.activeGroups[0].items[0].remove();
  view = state.P.cartPageVals(page, '');
  assert.equal(view.empty, true);
  assert.equal(view.cartTabs.length, 0);
  assert.equal(view.activeGroups.length, 0);
});

test('room delivery slots start exactly one hour ahead and identify tomorrow', () => {
  const state = app();
  const now = new Date(2026, 11, 22, 23, 25, 0);
  const slots = state.P.deliveryTimeOptions(now);
  assert.equal(slots.length, 25);
  assert.deepEqual(plain(slots[0]), {value: 'ready', label: 'По готовности'});
  assert.equal(slots[1].label, 'Завтра, 00:25');
  for (let i = 1; i < slots.length; i++) {
    assert.equal(new Date(slots[i].value).getTime() - now.getTime(), i * 3600000);
  }
});

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: delivery time stays separate for restaurants, hotels and ordinary services`, () => {
    const clock = {value: new Date(2026, 11, 22, 13, 25).getTime()};
    const storage = new Map();
    const state = app('?hotel=1', storage, clock);
    state.CAT.cart.add('cappuccino');
    state.CAT.cart.add('tokyo:cappuccino');
    state.CAT.cart.add('breakfast');
    const editor = deliveryEditor(state, suffix);
    assert.equal(editor.view().showDeliveryTime, true);
    assert.equal(editor.view().deliveryTimeValue, 'ready');
    const first = editor.view().deliveryTimeOptions[1];
    assert.equal(first.label, '14:25');
    editor.view().onDeliveryTime({target: {value: first.value}});
    editor.view().openDelivery();
    fillDelivery(editor);
    editor.view().saveDelivery();
    assert.equal(editor.view().deliveryTimeValue, first.value);
    editor.view().cartTabs.find(tab => tab.id === 'cart-tab-room-service-tokyo').pick();
    assert.equal(editor.view().deliveryTimeValue, 'ready');
    const second = editor.view().deliveryTimeOptions[2];
    editor.view().onDeliveryTime({target: {value: second.value}});
    editor.view().cartTabs.find(tab => tab.id === 'cart-tab-services').pick();
    assert.equal(editor.view().showDeliveryTime, false);
    editor.view().cartTabs.find(tab => tab.id === 'cart-tab-room-service').pick();
    assert.equal(editor.view().deliveryTimeValue, first.value);
    clock.value += 60000;
    const restored = deliveryEditor(app('?hotel=1', storage, clock), suffix);
    assert.equal(restored.view().deliveryTimeValue, first.value);
    assert.ok(restored.view().deliveryTimeOptions.some(slot => slot.value === first.value));
    assert.equal(deliveryEditor(app('?hotel=2', storage, clock), suffix).view().deliveryTimeValue, 'ready');
  });
}

test('sidebar saves the selected delivery time only with the separately confirmed restaurant order', () => {
  const clock = {value: new Date(2026, 11, 22, 13, 25).getTime()};
  const state = app('?hotel=1', new Map(), clock);
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('breakfast');
  const editor = deliveryEditor(state, 'Desktop', {checkout: true});
  const chosen = editor.view().deliveryTimeOptions[2];
  editor.view().onDeliveryTime({target: {value: chosen.value}});
  editor.view().activeGroups[0].book();
  fillDelivery(editor);
  editor.view().saveDelivery();
  assert.equal(state.CAT.cart.lastOrder(), null);
  editor.view().activeGroups[0].book();
  assert.equal(state.CAT.cart.lastOrder().deliveryAt, chosen.value);
  assert.ok(state.P.successVals({}, 'Desktop').orderLines[0].properties.includes('Когда принести: 15:25'));
  assert.equal(state.CAT.cart.countOf('breakfast'), 1);
  state.CAT.cart.add('cappuccino');
  assert.equal(deliveryEditor(state).view().deliveryTimeValue, 'ready');
});

test('expired or invalid delivery times revert to ready without affecting service orders', () => {
  const clock = {value: new Date(2026, 11, 22, 13, 25).getTime()};
  const state = app('?hotel=1', new Map(), clock);
  state.CAT.cart.add('cappuccino');
  state.CAT.cart.add('breakfast');
  const editor = deliveryEditor(state);
  editor.view().onDeliveryTime({target: {value: 'invalid'}});
  assert.equal(editor.view().deliveryTimeValue, 'ready');
  editor.view().onDeliveryTime({target: {value: editor.view().deliveryTimeOptions[1].value}});
  clock.value += 2 * 3600000;
  assert.equal(editor.view().deliveryTimeValue, 'ready');
  editor.view().cartTabs.find(tab => tab.id === 'cart-tab-services').pick();
  editor.view().activeGroups[0].book();
  assert.equal(state.CAT.cart.lastOrder().deliveryAt, undefined);
});

test('idle delivery chips refresh at the next minute, retain their selected value and stop their clock', () => {
  const clock = {value: new Date(2026, 11, 22, 13, 25).getTime()};
  const state = app('?hotel=1', new Map(), clock);
  state.CAT.cart.add('iced-coffee');
  const editor = deliveryEditor(state);
  const chosen = editor.view().deliveryTimeOptions[2];
  editor.view().onDeliveryTime({target: {value: chosen.value}});
  let tick, delay, cleared = 0;
  state.setTimeout = (callback, timeout) => { tick = callback; delay = timeout; return 7; };
  state.clearTimeout = id => { assert.equal(id, 7); cleared++; };
  const row = {isConnected: true, getClientRects() { return [{}]; }, querySelector() { return null; }};
  editor.view().setDeliveryTimeRow(row);
  assert.ok(delay > 0 && delay <= 60020);
  clock.value = new Date(2026, 11, 22, 14, 27).getTime();
  tick();
  const shifted = editor.view();
  assert.equal(shifted.deliveryTimeOptions[1].value, chosen.value);
  shifted.setDeliveryTimeRow(row);
  assert.equal(shifted.deliveryTimeChips.find(chip => chip.checked === 'true').value, chosen.value);
  clock.value = new Date(2026, 11, 22, 15, 26).getTime();
  tick();
  editor.view().setDeliveryTimeRow(row);
  assert.equal(editor.view().deliveryTimeChips[0].checked, 'true', 'idle expiry selects ready');
  state.P.clearDeliveryClock(editor.comp);
  assert.equal(cleared, 1);
});

test('delivery time chips select a single time and support arrows, Home and End with focus return', () => {
  const clock = {value: new Date(2026, 11, 22, 13, 25).getTime()};
  const state = app('?hotel=1', new Map(), clock);
  state.CAT.cart.add('iced-coffee');
  const editor = deliveryEditor(state);
  let chips = editor.view().deliveryTimeChips;
  assert.equal(chips[0].label, 'По готовности');
  assert.equal(chips[0].checked, 'true');
  assert.equal(chips.filter(chip => chip.tabIndex === 0).length, 1);
  const chosen = chips[2].value;
  chips[2].pick();
  chips = editor.view().deliveryTimeChips;
  assert.equal(chips.find(chip => chip.checked === 'true').value, chosen);
  let focused = 0;
  chips[2].setEl({focus() { focused++; }});
  assert.equal(focused, 1);
  let prevented = 0;
  const key = name => ({key: name, preventDefault() { prevented++; }});
  chips[2].onKey(key('ArrowRight'));
  assert.equal(editor.view().deliveryTimeValue, chips[3].value);
  editor.view().deliveryTimeChips[3].onKey(key('Home'));
  assert.equal(editor.view().deliveryTimeValue, 'ready');
  editor.view().deliveryTimeChips[0].onKey(key('End'));
  assert.equal(editor.view().deliveryTimeValue, chips[chips.length - 1].value);
  editor.view().deliveryTimeChips[chips.length - 1].onKey(key('ArrowRight'));
  assert.equal(editor.view().deliveryTimeValue, 'ready');
  editor.view().deliveryTimeChips[0].onKey(key('ArrowLeft'));
  assert.equal(editor.view().deliveryTimeValue, chips[chips.length - 1].value);
  assert.equal(prevented, 5);
});

test('keeping a chosen slot after a minute change preserves an hourly list without near duplicates', () => {
  const state = app();
  const selected = new Date(2026, 11, 22, 15, 25).toISOString();
  const slots = state.P.deliveryTimeOptions(new Date(2026, 11, 22, 14, 27), selected);
  assert.equal(slots.length, 25);
  assert.equal(slots[1].value, selected);
  for (let i = 2; i < slots.length; i++) {
    assert.equal(Date.parse(slots[i].value) - Date.parse(slots[i - 1].value), 3600000);
  }
});
