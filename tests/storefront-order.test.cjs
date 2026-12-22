const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../chain');

function app(storage = new Map(), search = '?hotel=1', now = 1800000000000) {
  const clock = {now}, timers = new Map();
  let serial = 0;
  class Clock extends Date {static now() {return clock.now;}}
  const context = vm.createContext({URL, URLSearchParams, Date: Clock, innerWidth: 1440,
    location: {search, href: 'http://example.test/chain/MainDesktop.html' + search},
    ChainVersion: {networkEnabled: true},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)},
    addEventListener() {},
    setTimeout(fn, delay) {const id = ++serial; timers.set(id, {fn, delay}); return id;},
    clearTimeout(id) {timers.delete(id);},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  });
  context.window = context;
  for (const file of ['catalog.js', 'proto-logic.js', 'chain-landing.js', 'cart-delivery.js', 'order-tracking.js', 'storefront-order.js']) {
    if (fs.existsSync(path.join(root, file))) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  function component(name) {
    const html = fs.readFileSync(path.join(root, name + '.html'), 'utf8');
    const script = html.match(/<script type="text\/x-dc-logic"[^>]*data-props='([^']+)'[^>]*>([\s\S]*?)<\/script>/);
    const props = Object.fromEntries(Object.entries(JSON.parse(script[1])).map(([k, v]) => [k, v.default]));
    const Component = vm.runInContext('(function () {' + script[2] + ';return Component;})()', context);
    return new Component(props);
  }
  function place(id) {
    context.CAT.cart.add(id);
    return context.CAT.cart.placeOrder(context.CAT.orderGroupOf(id));
  }
  return {context, clock, timers, storage, component, place};
}

test('only wide storefronts with an actual room-service order show tracking', () => {
  const a = app();
  for (const name of ['MainTablet', 'MainDesktop']) {
    assert.equal(a.component(name).renderVals().storefrontOrderOn, false);
  }
  a.place('breakfast');
  assert.equal(a.component('MainTablet').renderVals().storefrontOrderOn, false);
  a.place('caprese');
  a.component('SuccessTablet').renderVals();
  for (const name of ['MainTablet', 'MainDesktop']) {
    const view = a.component(name).renderVals();
    assert.equal(view.storefrontOrderOn, true);
    assert.equal(view.storefrontOrder.restaurant, 'Лобби-бар');
    assert.equal(view.storefrontOrder.status, 'Заказ принят');
  }
  assert.ok(!a.component('Main').renderVals().storefrontOrderOn);
});

test('storefront continues the receipt clock across navigation and reload', () => {
  const a = app(); a.place('caprese');
  const receipt = a.component('SuccessTablet');
  receipt.renderVals();
  a.clock.now += 6000;
  const page = a.component('MainTablet');
  let view = page.renderVals();
  assert.equal(view.storefrontOrder.status, 'Заказ готовится');
  view.storefrontOrder.setEl({isConnected: true});
  assert.equal(a.timers.size, 1);
  const [timerId, timer] = a.timers.entries().next().value;
  assert.equal(timer.delay, 4000);
  a.timers.delete(timerId); a.clock.now += timer.delay; timer.fn();
  view = page.renderVals();
  assert.equal(view.storefrontOrder.status, 'Заказ несут в номер');
  assert.equal(receipt.renderVals().trackingStep, 2);
  page.componentWillUnmount();
  assert.equal(a.timers.size, 0);
  const restored = app(a.storage, '?hotel=1', a.clock.now);
  assert.equal(restored.component('MainDesktop').renderVals().storefrontOrder.status, 'Заказ несут в номер');
});

test('a later services checkout keeps the restaurant widget and its link opens the original receipt', () => {
  const a = app(); const food = a.place('tokyo:caprese');
  a.component('SuccessTablet').renderVals();
  const services = a.place('breakfast');
  const view = a.component('MainDesktop').renderVals();
  assert.equal(view.storefrontOrder.restaurant, 'Суши-бар «Токио»');
  const target = new URL(view.storefrontOrder.href, a.context.location.href);
  assert.equal(target.pathname, '/chain/SuccessDesktop.html');
  assert.equal(target.searchParams.get('hotel'), '1');
  assert.equal(target.searchParams.get('order'), food.no);
  const opened = app(a.storage, target.search, a.clock.now);
  const receipt = opened.component('SuccessDesktop').renderVals();
  assert.equal(receipt.orderNo, food.no);
  assert.equal(receipt.orderLines[0].name, 'Капрезе');
  assert.equal(receipt.trackingOn, true);
  assert.equal(opened.context.CAT.cart.lastOrder().no, services.no);
});

test('delivery offers rating and a submitted review removes the storefront widget', () => {
  const a = app(); a.place('caprese');
  const receipt = a.component('SuccessTablet'); receipt.renderVals();
  a.clock.now += 15000;
  const page = a.component('MainTablet');
  const view = page.renderVals();
  assert.equal(view.storefrontOrder.status, 'Заказ доставлен');
  assert.equal(view.storefrontOrder.ratingOn, true);
  assert.equal(view.storefrontOrder.progressOn, false);
  view.storefrontOrder.setEl({isConnected: true});
  assert.equal(a.timers.size, 1);
  receipt.renderVals().ratingStars[4].pick();
  assert.equal(page.renderVals().storefrontOrderOn, false);
  assert.equal(a.timers.size, 0);
  const restored = app(a.storage, '?hotel=1', a.clock.now);
  assert.equal(restored.component('MainDesktop').renderVals().storefrontOrderOn, false);
});

test('a restaurant order never leaks into another hotel or the network landing', () => {
  const a = app(); a.place('caprese'); a.component('SuccessTablet').renderVals();
  const other = app(a.storage, '?hotel=2', a.clock.now);
  assert.equal(other.component('MainTablet').renderVals().storefrontOrderOn, false);
  const network = app(a.storage, '', a.clock.now);
  assert.equal(network.component('MainDesktop').renderVals().storefrontOrderOn, false);
});

test('rating controls replace progress only at the delivery boundary', () => {
  const a = app(); a.place('caprese');
  a.component('SuccessTablet').renderVals();
  const page = a.component('MainTablet');
  a.clock.now += 14999;
  let view = page.renderVals().storefrontOrder;
  assert.equal(view.progressOn, true);
  assert.equal(view.ratingOn, false);
  assert.equal(view.ratingStars.length, 0);
  assert.equal(view.closeOn, false);
  a.clock.now++;
  view = page.renderVals().storefrontOrder;
  assert.equal(view.progressOn, false);
  assert.equal(view.ratingOn, true);
  assert.equal(view.ratingStars.length, 5);
  assert.equal(view.closeOn, true);
});

for (const rating of [4, 5]) test(`${rating} stars in the widget submit immediately and show thanks`, () => {
  const a = app(); const order = a.place('caprese');
  a.component('SuccessTablet').renderVals(); a.clock.now += 15000;
  const page = a.component('MainTablet');
  page.renderVals().storefrontOrder.ratingStars[rating - 1].pick();
  const view = page.renderVals().storefrontOrder;
  assert.equal(view.thanksOn, true);
  assert.equal(view.ratingOn, false);
  assert.equal(view.feedbackCommentOn, false);
  assert.equal(view.feedbackMessage, 'Спасибо за ваш отзыв');
  const saved = [...a.storage.entries()].find(([key]) => key.startsWith('uslugi-chain-order-feedback-v1:'));
  assert.equal(JSON.parse(saved[1]).rating, rating);
  assert.equal(JSON.parse(saved[1]).orderNo, order.no);
  assert.equal(a.component('MainDesktop').renderVals().storefrontOrderOn, false);
});

test('a low widget rating submits its comment together and retains invalid drafts', () => {
  const a = app(); a.place('caprese'); a.component('SuccessTablet').renderVals();
  a.clock.now += 15000;
  const page = a.component('MainTablet');
  page.renderVals().storefrontOrder.ratingStars[1].pick();
  let view = page.renderVals().storefrontOrder;
  assert.equal(view.feedbackCommentOn, true);
  assert.equal([...a.storage.keys()].some(key => key.startsWith('uslugi-chain-order-feedback-v1:')), false);
  assert.equal(view.submitFeedback({preventDefault() {}}), false);
  assert.ok(page.renderVals().storefrontOrder.feedbackError);
  view.onFeedbackComment({target: {value: '  Привезли холодным  '}});
  assert.equal(page.renderVals().storefrontOrder.submitFeedback({preventDefault() {}}), true);
  view = page.renderVals().storefrontOrder;
  assert.equal(view.thanksOn, true);
  assert.equal(view.feedbackMessage, 'Спасибо за отзыв, постараемся стать лучше.');
  const saved = [...a.storage.entries()].find(([key]) => key.startsWith('uslugi-chain-order-feedback-v1:'));
  assert.equal(JSON.parse(saved[1]).rating, 2);
  assert.equal(JSON.parse(saved[1]).comment, 'Привезли холодным');
});

test('closing the delivered rating hides only this order and sends no review', () => {
  const a = app(); a.place('caprese'); a.component('SuccessTablet').renderVals();
  a.clock.now += 15000;
  const page = a.component('MainTablet');
  page.renderVals().storefrontOrder.setEl({isConnected: true});
  page.renderVals().storefrontOrder.close();
  assert.equal(page.renderVals().storefrontOrderOn, false);
  assert.equal(a.timers.size, 0);
  assert.equal([...a.storage.keys()].some(key => key.startsWith('uslugi-chain-order-feedback-v1:')), false);
  const restored = app(a.storage, '?hotel=1', a.clock.now);
  assert.equal(restored.component('MainDesktop').renderVals().storefrontOrderOn, false);
  restored.place('tokyo:caprese'); restored.component('SuccessTablet').renderVals();
  assert.equal(restored.component('MainTablet').renderVals().storefrontOrderOn, true);
  assert.equal(restored.component('MainTablet').renderVals().storefrontOrder.status, 'Заказ принят');
});

test('the rating invitation expires exactly five minutes after delivery without sending a draft', () => {
  const a = app(); a.place('caprese'); a.component('SuccessTablet').renderVals();
  const page = a.component('MainTablet');
  a.clock.now += 15000;
  page.renderVals().storefrontOrder.ratingStars[1].pick();
  page.renderVals().storefrontOrder.onFeedbackComment({target: {value: 'Привезли холодным'}});
  a.clock.now += 299999;
  assert.equal(page.renderVals().storefrontOrderOn, true);
  a.clock.now++;
  assert.equal(page.renderVals().storefrontOrderOn, false);
  assert.equal([...a.storage.keys()].some(key => key.startsWith('uslugi-chain-order-feedback-v1:')), false);
  const restored = app(a.storage, '?hotel=1', a.clock.now);
  assert.equal(restored.component('MainDesktop').renderVals().storefrontOrderOn, false);
  restored.place('tokyo:caprese'); restored.component('SuccessTablet').renderVals();
  restored.clock.now += 15000;
  assert.equal(restored.component('MainDesktop').renderVals().storefrontOrder.ratingOn, true);
});

test('an idle delivered widget rerenders at its rating deadline', () => {
  const a = app(); a.place('caprese'); a.component('SuccessTablet').renderVals();
  a.clock.now += 15000;
  const page = a.component('MainDesktop');
  const view = page.renderVals().storefrontOrder;
  view.setEl({isConnected: true});
  view.setEl({isConnected: true});
  assert.equal(a.timers.size, 1);
  const [id, timer] = a.timers.entries().next().value;
  assert.equal(timer.delay, 300000);
  a.timers.delete(id); a.clock.now += timer.delay; timer.fn();
  assert.equal(page.state.storefrontOrderTick, a.clock.now);
  assert.equal(page.renderVals().storefrontOrderOn, false);
  assert.equal(a.timers.size, 0);
});

test('returning to the storefront preserves the remaining rating time and unmount cancels its timer', () => {
  const a = app(); a.place('caprese'); a.component('SuccessTablet').renderVals();
  a.clock.now += 135000;
  const restored = app(a.storage, '?hotel=1', a.clock.now);
  const page = restored.component('MainTablet');
  assert.equal(page.renderVals().storefrontOrder.ratingOn, true);
  page.renderVals().storefrontOrder.setEl({isConnected: true});
  assert.equal(restored.timers.size, 1);
  assert.equal(restored.timers.values().next().value.delay, 180000);
  page.componentWillUnmount();
  assert.equal(restored.timers.size, 0);
});
