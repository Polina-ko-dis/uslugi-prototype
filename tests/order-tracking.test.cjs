const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '../chain');

function app(storage = new Map(), hotel = '1') {
  const clock = {now: 1800000000000}, timers = new Map();
  let serial = 0;
  class Clock extends Date { static now() { return clock.now; } }
  const context = vm.createContext({URL, URLSearchParams, Date: Clock,
    location: {search: '?hotel=' + hotel},
    document: {body: {getAttribute() { return null; }}},
    localStorage: {getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key)},
    addEventListener() {},
    setTimeout(fn, delay) { const id = ++serial; timers.set(id, {fn, delay}); return id; },
    clearTimeout(id) { timers.delete(id); },
    DCLogic: class { constructor(props) { this.props = props; this.state = {}; }
      setState(patch) { Object.assign(this.state, patch); } }
  });
  context.window = context;
  for (const file of ['catalog.js', 'proto-logic.js', 'order-tracking.js']) {
    if (fs.existsSync(path.join(root, file))) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  function component(suffix = '', props = {}) {
    const html = fs.readFileSync(path.join(root, 'Success' + suffix + '.html'), 'utf8');
    const script = html.match(/<script type="text\/x-dc-logic"[^>]*>([\s\S]*?)<\/script>/)[1];
    const Component = vm.runInContext('(function () {' + script + ';return Component;})()', context);
    return new Component({payment: 'hotel', status: 'confirmed', ...props});
  }
  function order(id = 'caprese') {
    context.CAT.cart.add(id);
    return context.CAT.cart.placeOrder(context.CAT.orderGroupOf(id));
  }
  function tick() {
    const entry = timers.entries().next().value;
    assert.ok(entry, 'tracking clock is scheduled');
    timers.delete(entry[0]); clock.now += entry[1].delay; entry[1].fn();
  }
  return {context, clock, timers, storage, component, order, tick};
}

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: tracks only confirmed room-service orders`, () => {
    const a = app();
    assert.equal(a.component(suffix).renderVals().trackingOn, false);
    a.order('breakfast');
    assert.equal(a.component(suffix).renderVals().trackingOn, false);
    const order = a.order();
    assert.equal(order.createdAt, a.clock.now);
    assert.equal(a.component(suffix).renderVals().trackingOn, true);
    for (const props of [{status: 'failed'}, {status: 'checking'}, {payment: 'pending'}]) {
      assert.equal(a.component(suffix, props).renderVals().trackingOn, false);
    }
  });

  test(`${suffix || 'Phone'}: advances at 5-second boundaries, finishes green and stops`, () => {
    const a = app(); a.order(); const comp = a.component(suffix);
    const el = {isConnected: true};
    let view = comp.renderVals();
    assert.equal(view.trackingStep, 0); assert.equal(view.ratingOn, false);
    view.setTrackingEl(el); view.setTrackingEl(el);
    assert.equal(a.timers.size, 1);
    a.clock.now += 4999;
    assert.equal(comp.renderVals().trackingStep, 0);
    a.clock.now += 1;
    assert.equal(comp.renderVals().trackingStep, 1);
    a.clock.now += 5000;
    assert.equal(comp.renderVals().trackingStep, 2);
    a.clock.now += 5000;
    view = comp.renderVals(); view.setTrackingEl(el);
    assert.equal(view.trackingStep, 3); assert.equal(view.trackingTitle, 'Заказ доставлен');
    assert.equal(view.ratingOn, true); assert.equal(view.trackingColor, '#1E9E5A');
    assert.equal(a.timers.size, 0);
    assert.equal(a.component(suffix).renderVals().trackingStep, 3, 'remount retains delivery progress');
  });
}

test('clock advances through each step and is cleared on unmount', () => {
  const a = app(); a.order(); const comp = a.component('Desktop');
  const el = {isConnected: true};
  comp.renderVals().setTrackingEl(el);
  a.tick(); assert.equal(comp.renderVals().trackingStep, 1);
  comp.renderVals().setTrackingEl(el);
  a.tick(); assert.equal(comp.renderVals().trackingStep, 2);
  comp.renderVals().setTrackingEl(el);
  comp.componentWillUnmount(); assert.equal(a.timers.size, 0);
});

for (const rating of [4, 5]) test(`${rating} stars submit immediately and survive reload`, () => {
  const a = app(); const order = a.order(); const comp = a.component();
  a.clock.now += 15000;
  comp.renderVals().ratingStars[rating - 1].pick();
  assert.equal(comp.renderVals().feedbackThanks, true);
  assert.equal(comp.renderVals().feedbackMessage, 'Спасибо за ваш отзыв');
  assert.equal(comp.renderVals().ratingOn, false);
  const saved = [...a.storage.entries()].find(([key]) => key.startsWith('uslugi-chain-order-feedback-v1:'));
  const payload = JSON.parse(saved[1]);
  assert.equal(payload.rating, rating); assert.equal(payload.comment, '');
  assert.equal(payload.orderNo, order.no); assert.equal(payload.restaurantId, 'lobby-bar');
  assert.equal(a.component().renderVals().feedbackThanks, true);
});

for (const rating of [1, 2, 3]) test(`${rating} stars wait for a comment and submit it with the rating`, () => {
  const a = app(); a.order(); const comp = a.component();
  const earlyPick = comp.renderVals().ratingStars[rating - 1].pick;
  earlyPick(); assert.equal(comp.renderVals().ratingValue, 0, 'cannot rate before delivery');
  a.clock.now += 15000;
  comp.renderVals().ratingStars[rating - 1].pick();
  assert.equal(comp.renderVals().feedbackCommentOn, true);
  assert.equal(comp.renderVals().feedbackThanks, false);
  assert.equal(comp.renderVals().submitFeedback(), false);
  assert.ok(comp.renderVals().feedbackError);
  comp.renderVals().onFeedbackComment({target: {value: '  Принесите еду горячей  '}});
  assert.equal(comp.renderVals().submitFeedback(), true);
  assert.equal(comp.renderVals().feedbackMessage, 'Спасибо за отзыв, постараемся стать лучше.');
  const saved = [...a.storage.entries()].find(([key]) => key.startsWith('uslugi-chain-order-feedback-v1:'));
  assert.equal(JSON.parse(saved[1]).rating, rating);
  assert.equal(JSON.parse(saved[1]).comment, 'Принесите еду горячей');
});

test('storage failure preserves the rating/comment and allows retry', () => {
  const a = app(); a.order(); const comp = a.component(); a.clock.now += 15000;
  comp.renderVals().ratingStars[1].pick();
  comp.renderVals().onFeedbackComment({target: {value: 'Очень долго'}});
  const save = a.context.localStorage.setItem;
  a.context.localStorage.setItem = () => { throw Error('Storage unavailable'); };
  assert.equal(comp.renderVals().submitFeedback(), false);
  assert.equal(comp.renderVals().feedbackThanks, false);
  assert.equal(comp.renderVals().feedbackComment, 'Очень долго');
  assert.equal(comp.renderVals().ratingValue, 2);
  a.context.localStorage.setItem = save;
  assert.equal(comp.renderVals().submitFeedback(), true);
});

test('a different restaurant order gets independent progress and feedback', () => {
  const a = app(); a.order(); const first = a.component(); a.clock.now += 15000;
  first.renderVals().ratingStars[4].pick();
  a.order('tokyo:caprese');
  const view = a.component().renderVals();
  assert.equal(view.trackingStep, 0); assert.equal(view.feedbackThanks, false);
});
