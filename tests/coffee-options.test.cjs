const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../chain');

function app(restaurant = 'lobby-bar', storage = new Map(), hotel = 2) {
  const search = '?hotel=' + hotel + '&restaurant=' + restaurant;
  const context = {
    URL, URLSearchParams, innerWidth: 1440,
    location: {search, href: 'https://example.test/chain/RoomService.html' + search},
    ChainVersion: {enabled: true, networkEnabled: true},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)},
    addEventListener() {}, setTimeout() {}, clearTimeout() {},
    history: {replaceState(_s, _t, href) {context.location.href = new URL(href, context.location.href).href;}},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['catalog.js', 'proto-logic.js', 'chain-landing.js', 'room-service-menu.js']) vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), context);
  const html = fs.readFileSync(path.join(root, 'RoomService.html'), 'utf8');
  const match = html.match(/<script type="text\/x-dc-logic" data-dc="[^"]+" data-props='([^']+)'>([\s\S]*?)<\/script>/);
  const props = Object.fromEntries(Object.entries(JSON.parse(match[1])).map(([k,v]) => [k, v.default]));
  const Cls = vm.runInContext(`(function(){${match[2]};return Component;})()`, context);
  const page = new Cls(props);
  page.flyToCart = function () {};
  return {context, page, view: () => page.renderVals(), card: () => page.renderVals().menuSections[0].dishes[0]};
}

function select(state, id) {state.view().coffee.options.find(option => option.id === id).pick();}
function selectMilk(state, id) {state.view().coffee.milkOptions.find(option => option.id === id).pick();}

test('milk settings appear only for cappuccino and latte and default to regular milk', () => {
  const state = app();
  state.card().add();
  assert.equal(state.view().coffee.milkOn, false);
  select(state, 'americano');
  assert.equal(state.view().coffee.milkOn, false);
  for (const type of ['cappuccino', 'latte']) {
    select(state, type);
    assert.equal(state.view().coffee.milkOn, true);
    assert.deepEqual(Array.from(state.view().coffee.milkOptions, option => option.name), ['Обычное молоко', 'Безлактозное молоко', 'Миндальное молоко']);
    assert.equal(state.view().coffee.milkOptions.find(option => option.checked).id, 'regular');
  }
  selectMilk(state, 'almond');
  assert.equal(state.view().coffee.selectedMilkName, 'Миндальное молоко');
  assert.equal(state.view().coffee.priceLabel, '350 ₽');
  select(state, 'cappuccino');
  assert.equal(state.view().coffee.selectedMilkName, 'Миндальное молоко');
  select(state, 'espresso');
  assert.equal(state.view().coffee.milkOn, false);
  assert.equal(state.view().coffee.selectedMilkName, '');
  state.view().coffee.add();
  assert.equal(state.context.CAT.cart.lines()[0].id, 'cappuccino:espresso');
  state.card().add(); select(state, 'latte');
  assert.equal(state.view().coffee.selectedMilkName, 'Обычное молоко');
});

test('different milk choices stay separate while identical choices merge across reload and checkout', () => {
  const storage = new Map();
  let state = app('tokyo', storage);
  state.card().add(); select(state, 'latte'); state.view().coffee.add();
  state.card().add(); selectMilk(state, 'almond'); state.view().coffee.add();
  state.card().add(); state.view().coffee.add();
  state.card().add(); select(state, 'cappuccino'); selectMilk(state, 'lactose-free'); state.view().coffee.add();
  state = app('tokyo', storage);
  const lines = state.context.CAT.cart.lines();
  assert.equal(lines.length, 3);
  assert.equal(state.card().quantity, 4);
  assert.equal(state.context.CAT.cart.total(), 1370);
  const items = lines.map(line => state.context.CAT.byId[line.id]);
  assert.deepEqual(Array.from(items, item => item.milkType), ['regular', 'almond', 'lactose-free']);
  assert.deepEqual(Array.from(lines, line => line.count), [1, 2, 1]);
  assert.match(items[1].name, /Латте.*Миндальное молоко/);
  assert.match(items[2].name, /Капучино.*Безлактозное молоко/);
  assert.ok(items.every(item => item.restaurantId === 'tokyo'));
  assert.equal(app('lobby-bar', storage).card().quantity, 0);
  const order = state.context.CAT.cart.placeOrder('room-service-tokyo');
  assert.equal(order.total, 1370);
  assert.equal(order.lines.length, 3);
  const restored = app('tokyo', storage);
  const restoredOrder = restored.context.CAT.cart.lastOrder();
  assert.equal(restored.context.CAT.byId[restoredOrder.lines[1].id].milkType, 'almond');
});

test('closing milk changes discards the draft and reopening restores the last successful choice', () => {
  const state = app();
  state.card().add(); select(state, 'latte'); selectMilk(state, 'almond'); state.view().coffee.add();
  state.card().add();
  assert.equal(state.view().coffee.selectedMilkName, 'Миндальное молоко');
  selectMilk(state, 'lactose-free'); state.view().coffee.close();
  state.card().add();
  assert.equal(state.view().coffee.selectedMilkName, 'Миндальное молоко');
  assert.equal(state.context.CAT.cart.count(), 1);
  state.page.state.coffeeMilk = 'missing';
  state.view().coffee.add();
  assert.equal(state.view().coffeeOn, true);
  assert.match(state.view().coffee.error, /молоко/);
  assert.equal(state.context.CAT.cart.count(), 1);
});

test('clicking the coffee card or pressing Enter opens its settings without adding', () => {
  const state = app();
  state.card().openCard();
  assert.equal(state.view().coffeeOn, true);
  assert.equal(state.context.CAT.cart.count(), 0);
  state.view().coffee.close();
  const target = {};
  state.card().onDetailKey({key: 'Enter', target, currentTarget: target, preventDefault() {}, stopPropagation() {}});
  assert.equal(state.view().coffeeOn, true);
  assert.equal(state.context.CAT.cart.count(), 0);
});

test('coffee plus opens configuration without adding and keeps plus beside the photo badge after save', () => {
  const state = app();
  state.card().add();
  assert.equal(state.context.CAT.cart.count(), 0);
  assert.equal(state.view().coffeeOn, true);
  assert.equal(state.view().coffee.options.length, 4);
  assert.equal(state.view().coffee.priceLabel, '250 ₽');
  state.view().coffee.add();
  assert.equal(state.context.CAT.cart.count(), 1);
  assert.equal(state.card().quantity, 1);
  assert.equal(state.card().inCart, true);
  assert.equal(state.card().showAdd, true);
  assert.equal(state.card().showStepper, false);
  state.card().add();
  assert.equal(state.view().coffeeOn, true);
  assert.equal(state.context.CAT.cart.count(), 1);
});

test('different coffee types retain their prices, names, photos and restaurant across reload and checkout', () => {
  const storage = new Map();
  let state = app('tokyo', storage);
  state.card().add(); select(state, 'latte'); state.view().coffee.add();
  state.card().add(); select(state, 'cappuccino'); state.view().coffee.add();
  state.card().add(); select(state, 'latte'); state.view().coffee.add();
  state = app('tokyo', storage);
  assert.equal(state.card().quantity, 3);
  assert.equal(state.context.CAT.cart.lines().length, 2);
  assert.equal(state.context.CAT.cart.total(), 1020);
  const items = state.context.CAT.cart.lines().map(line => state.context.CAT.byId[line.id]);
  assert.deepEqual(Array.from(items, item => item.name), ['Кофе — Латте', 'Кофе — Капучино']);
  assert.ok(items.every(item => item.restaurantId === 'tokyo' && item.img === 'assets/room-service/lobby-bar/coffee.png'));
  assert.equal(app('lobby-bar', storage).card().quantity, 0);
  assert.equal(app('tokyo', storage, 3).context.CAT.cart.count(), 0);
  const order = state.context.CAT.cart.placeOrder('room-service-tokyo');
  assert.equal(order.total, 1020);
  assert.equal(order.lines.length, 2);
});

test('closing coffee immediately discards an unapplied choice without adding to the cart', () => {
  const state = app();
  for (const choice of ['espresso', 'latte']) {
    state.card().add(); select(state, choice); state.view().coffee.close();
    assert.equal(state.view().coffeeOn, false);
    assert.equal(state.context.CAT.cart.count(), 0);
    state.card().add();
    assert.equal(state.view().coffee.selectedName, 'Эспрессо');
    state.view().coffee.close();
  }
});

test('adding saves the selected type, while invalid selection or limit keeps the editor open', () => {
  const state = app();
  state.card().add(); select(state, 'latte'); state.view().coffee.add();
  assert.equal(state.context.CAT.cart.total(), 350);
  assert.equal(state.view().coffeeOn, false);
  state.card().add(); state.page.state.coffeeChoice = 'missing'; state.view().coffee.add();
  assert.equal(state.view().coffeeOn, true);
  assert.ok(state.view().coffee.error);
  select(state, 'latte');
  for (let i = 0; i < 8; i++) {state.view().coffee.add(); state.card().add(); select(state, 'latte');}
  state.view().coffee.add();
  assert.equal(state.context.CAT.cart.count(), 9);
  assert.equal(state.view().coffeeOn, true);
  assert.ok(state.view().coffee.error);
});

test('closing after a successful save reopens the last saved choice and double submit adds only once', () => {
  const state = app();
  state.card().add(); select(state, 'latte');
  const save = state.view().coffee.add;
  save(); save();
  assert.equal(state.context.CAT.cart.count(), 1);
  state.card().add();
  assert.equal(state.view().coffee.selectedName, 'Латте');
  select(state, 'americano'); state.view().coffee.close();
  state.card().add();
  assert.equal(state.view().coffee.selectedName, 'Латте');
  state.view().coffee.close();
  assert.equal(state.view().coffeeOn, false);
});

test('a failed persistent save keeps the chosen coffee open and leaves the basket unchanged for retry', () => {
  const state = app();
  state.card().add(); select(state, 'latte'); selectMilk(state, 'lactose-free');
  const setItem = state.context.localStorage.setItem;
  state.context.localStorage.setItem = () => {throw new Error('Storage quota exceeded');};
  state.view().coffee.add();
  assert.equal(state.view().coffeeOn, true);
  assert.equal(state.view().coffee.selectedName, 'Латте');
  assert.equal(state.view().coffee.selectedMilkName, 'Безлактозное молоко');
  assert.ok(state.view().coffee.error);
  assert.equal(state.context.CAT.cart.count(), 0);
  state.context.localStorage.setItem = setItem;
  state.view().coffee.add();
  assert.equal(state.context.CAT.cart.count(), 1);
  assert.equal(state.context.CAT.byId[state.context.CAT.cart.lines()[0].id].milkType, 'lactose-free');
  assert.equal(state.view().coffeeOn, false);
});

test('Escape closes edited coffee immediately on every opening without changing the cart', () => {
  const state = app();
  let prevented = 0;
  const escape = {key: 'Escape', preventDefault() {prevented++;}, stopPropagation() {}};
  for (let i = 0; i < 3; i++) {
    state.card().add(); select(state, 'latte');
    state.view().coffee.onKey(escape);
    assert.equal(state.view().coffeeOn, false);
  }
  assert.equal(prevented, 3);
  assert.equal(state.context.CAT.cart.count(), 0);
});

test('the coffee backdrop closes an edited choice immediately while clicks inside keep it open', () => {
  const state = app();
  state.card().add(); select(state, 'latte');
  const dialog = {getBoundingClientRect() {return {left:100,right:900,top:100,bottom:700};}};
  const click = {target:dialog,currentTarget:dialog,clientX:150,clientY:150,preventDefault() {}};
  state.view().coffee.backdrop(click);
  assert.equal(state.view().coffeeOn, true);
  state.view().coffee.backdrop({...click,clientX:50});
  assert.equal(state.view().coffeeOn, false);
  assert.equal(state.context.CAT.cart.count(), 0);
});
