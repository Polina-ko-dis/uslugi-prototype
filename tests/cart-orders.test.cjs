const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..', 'chain');

function app(search = '?hotel=1', storage = new Map()) {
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
  context.window = context;
  vm.createContext(context);
  for (const file of ['catalog.js', 'proto-logic.js', 'chain-landing.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  return context;
}

const plain = value => JSON.parse(JSON.stringify(value));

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
    assert.equal(values.popularCollectionOn, true);
    assert.ok(values.popularCollectionTrack.includes(values.accent));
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
  assert.equal(view.cartTabs.length, 1);
  assert.equal(view.activeGroups[0].id, 'room-service');
  assert.equal(view.cartTabs[0].selected, 'true');
  view.activeGroups[0].items[0].remove();
  view = state.P.cartPageVals(page, '');
  assert.equal(view.empty, true);
  assert.equal(view.cartTabs.length, 0);
  assert.equal(view.activeGroups.length, 0);
});
