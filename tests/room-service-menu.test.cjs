const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../chain');

function app(menu = true, hotel = 2, network = true, restaurant = null, storage = new Map()) {
  const search = (hotel ? '?hotel=' + hotel + '&' : '?') + 'ab=off&city=moscow' + (restaurant ? '&restaurant=' + encodeURIComponent(restaurant) : '');
  const context = {
    URL, URLSearchParams, innerWidth: 1440,
    location: {search, href: 'https://example.test/chain/' + (menu ? 'RoomService' : 'MainDesktop') + '.html' + search},
    ChainVersion: {enabled: true, networkEnabled: network, toggle() {}, toggleNetwork() {}},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)},
    addEventListener() {}, setTimeout() {}, clearTimeout() {},
    history: {replaceState(_state, _title, href) {context.location.href = new URL(href, context.location.href).href;}},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['catalog.js', 'proto-logic.js', 'chain-landing.js', 'room-service-menu.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), context);
  }
  const html = fs.readFileSync(path.join(root, menu ? 'RoomService.html' : 'MainDesktop.html'), 'utf8');
  const match = html.match(/<script type="text\/x-dc-logic" data-dc="[^"]+" data-props='([^']+)'>([\s\S]*?)<\/script>/);
  const props = Object.fromEntries(Object.entries(JSON.parse(match[1])).map(([k,v]) => [k, v.default]));
  const Cls = vm.runInContext(`(function(){${match[2]};return Component;})()`, context);
  return {context, page: new Cls(props)};
}

test('every ordinary room-service dish opens its own details without changing the cart', () => {
  for (const restaurant of ['lobby-bar', 'evening-moscow', 'tokyo', 'tbilisi', 'green-garden']) {
    const {page, context} = app(true, 2, true, restaurant);
    const dishes = page.renderVals().menuSections.flatMap(section => Array.from(section.dishes)).filter(dish => !dish.configurable);
    assert.equal(dishes.length, 10);
    for (const dish of dishes) {
      assert.equal(dish.detailRole, 'button');
      assert.equal(dish.detailTabIndex, 0);
      dish.openCard();
      const view = page.renderVals();
      assert.equal(view.roomDishOn, true);
      assert.equal(view.coffeeOn, false);
      assert.equal(view.roomDish.name, dish.name);
      assert.equal(view.roomDish.photo, dish.photo);
      assert.equal(view.roomDish.photoAlt, dish.photoAlt);
      assert.ok(view.roomDish.description.length > 20);
      for (const key of ['kcal', 'protein', 'fat', 'carbs']) assert.ok(Number.isFinite(view.roomDish[key]) && view.roomDish[key] >= 0, dish.id + ': ' + key);
      assert.equal(context.CAT.byId[dish.id].restaurantId, restaurant);
      assert.equal(context.CAT.cart.count(), 0);
      view.roomDish.close();
      assert.equal(page.renderVals().roomDishOn, false);
    }
  }
});

test('ordinary dish plus and stepper update quantity immediately without opening details', () => {
  const {page, context} = app(true, 2, true, 'tokyo');
  page.flyToCart = function () {};
  const dish = () => page.renderVals().menuSections[0].dishes.find(item => item.id === 'tokyo:iced-coffee');
  const button = {closest: selector => selector === 'button,a' ? {} : null};
  const click = {target: button, currentTarget: button, preventDefault() {}, stopPropagation() {}};
  dish().add(click);
  dish().openCard(click);
  assert.equal(page.renderVals().roomDishOn, false);
  assert.equal(page.renderVals().coffeeOn, false);
  assert.equal(dish().quantity, 1);
  assert.equal(dish().showStepper, true);
  assert.equal(dish().showAdd, false);
  dish().inc(click);
  assert.equal(dish().quantity, 2);
  dish().dec(click);
  assert.equal(dish().quantity, 1);
  dish().dec(click);
  assert.equal(dish().quantity, 0);
  assert.equal(dish().showAdd, true);
  assert.equal(context.CAT.cart.count(), 0);
});

test('adding from dish details saves one portion, closes once and keeps the restaurant quantity after reload', () => {
  for (const menu of [true, false]) {
    const storage = new Map();
    const {page, context} = app(menu, 2, true, 'tokyo', storage);
    page.flyToCart = function () {};
    const card = () => menu ? page.renderVals().menuSections[0].dishes[1] : page.renderVals().roomServiceDishes[1];
    const id = card().id;
    const price = context.CAT.byId[id].price;
    card().openCard();
    assert.equal(page.renderVals().roomDish.priceLabel, context.CAT.money(price));
    const add = page.renderVals().roomDish.add;
    add(); add();
    assert.equal(page.renderVals().roomDishOn, false);
    assert.equal(context.CAT.cart.countOf(id), 1);
    assert.equal(card().quantity, 1);
    assert.equal(card().showStepper, true);
    assert.equal(page.state.cartGroup, context.CAT.orderGroupOf(id));
    card().openCard(); page.renderVals().roomDish.add();
    assert.equal(context.CAT.cart.countOf(id), 2);
    assert.equal(context.CAT.cart.total(), price * 2);
    const restored = app(menu, 2, true, 'tokyo', storage);
    assert.equal(restored.context.CAT.cart.countOf(id), 2);
  }
});

test('a failed dish add or nine-portion limit keeps details open and preserves the cart', () => {
  const {page, context} = app();
  page.flyToCart = function () {};
  const card = () => page.renderVals().menuSections[0].dishes[1];
  const id = card().id;
  card().openCard();
  const setItem = context.localStorage.setItem;
  context.localStorage.setItem = () => {throw new Error('Storage quota exceeded');};
  page.renderVals().roomDish.add();
  assert.equal(page.renderVals().roomDishOn, true);
  assert.ok(page.renderVals().roomDish.error);
  assert.equal(context.CAT.cart.count(), 0);
  context.localStorage.setItem = setItem;
  page.renderVals().roomDish.add();
  assert.equal(page.renderVals().roomDishOn, false);
  assert.equal(context.CAT.cart.countOf(id), 1);
  for (let i = 0; i < 8; i++) context.CAT.cart.add(id, '', 1);
  card().openCard(); page.renderVals().roomDish.add();
  assert.equal(context.CAT.cart.countOf(id), 9);
  assert.equal(page.renderVals().roomDishOn, true);
  assert.match(page.renderVals().roomDish.error, /9 порций/);
});

test('dish details support keyboard, Escape, backdrop and focus restoration', () => {
  const {page} = app(true, 2, true, 'lobby-bar');
  const dish = () => page.renderVals().menuSections[0].dishes.find(item => item.id === 'iced-coffee');
  let focused = 0, prevented = 0;
  const opener = {isConnected: true, focus() {focused++;}};
  const key = value => ({key: value, target: opener, currentTarget: opener, preventDefault() {prevented++;}, stopPropagation() {}});
  for (const value of ['Enter', ' ']) {
    dish().onDetailKey(key(value));
    assert.equal(page.renderVals().roomDishOn, true);
    const previous = {...page.state};
    const dialog = {open: false, showModal() {this.open = true;}, close() {this.open = false;}};
    page.renderVals().roomDish.setDialog(dialog);
    assert.equal(dialog.open, true);
    page.renderVals().roomDish.onKey(key('Escape'));
    assert.equal(dialog.open, false);
    assert.equal(page.renderVals().roomDishOn, false);
    page.componentDidUpdate({}, previous);
  }
  assert.equal(focused, 2);
  assert.equal(prevented, 4);
  dish().openCard();
  const dialog = {getBoundingClientRect() {return {left:100,right:900,top:100,bottom:700};}};
  const inside = {target: dialog, currentTarget: dialog, clientX:150, clientY:150, preventDefault() {}};
  page.renderVals().roomDish.backdrop(inside);
  assert.equal(page.renderVals().roomDishOn, true);
  page.renderVals().roomDish.backdrop({...inside, clientX:50});
  assert.equal(page.renderVals().roomDishOn, false);
});

test('ordinary dishes on the hotel home use the same details without adding an item', () => {
  const {page, context} = app(false);
  for (const dish of page.renderVals().roomServiceDishes.filter(item => !item.configurable)) {
    dish.open({preventDefault() {}, stopPropagation() {}});
    assert.equal(page.renderVals().roomDishOn, true);
    assert.equal(page.renderVals().roomDish.name, dish.name);
    assert.equal(context.CAT.cart.count(), 0);
    page.renderVals().roomDish.close();
  }
});

test('restaurant menu collapsed cart hides a mixed total and restores a single-restaurant total', () => {
  const {page, context} = app(true, 2, true, 'evening-moscow');
  context.CAT.cart.add('cappuccino');
  context.CAT.cart.add('evening-moscow:cappuccino');
  assert.equal(page.renderVals().cartShowTotal, false);
  assert.equal(page.renderVals().cartAria, 'Корзина: 2 услуги');
  context.CAT.cart.setCount(context.CAT.cart.lines().find(line => line.id === 'cappuccino').key, 0);
  assert.equal(page.renderVals().cartShowTotal, true);
  assert.equal(page.renderVals().cartAria, 'Корзина: 1 услуга на 250 ₽');
});

test('menu opens from the room-service action and preserves hotel and city', () => {
  const {page} = app(false);
  const url = new URL(page.renderVals().roomServiceMenuHref, 'https://example.test/chain/');
  assert.equal(url.pathname, '/chain/RoomService.html');
  assert.equal(url.searchParams.get('hotel'), '2');
  assert.equal(url.searchParams.get('city'), 'moscow');
});

test('menu keeps all five sections and replaces the hotel catalog', () => {
  const {page} = app();
  const view = page.renderVals();
  assert.equal(view.hotelTitle, 'Заказ еды в номер');
  assert.equal(view.mainOn, false);
  assert.equal(view.roomServiceOn, false);
  assert.equal(view.roomServiceMenuOn, true);
  assert.deepEqual(Array.from(view.menuSections, s => s.label), ['Напитки', 'Салаты', 'Супы', 'Горячее', 'Десерты']);
  assert.ok(view.menuSections.every(s => s.dishes.length > 0));
  assert.equal(new URL(view.networkHref, 'https://example.test').searchParams.get('hotel'), '2');
});

test('restaurant menu identifies the selected restaurant and its order conditions', () => {
  const restaurants = [
    ['lobby-bar', 'Заказ из Лобби-бара', 'Лобби-бар · 08:00–22:00'],
    ['evening-moscow', 'Заказ из «Вечерней Москвы»', 'Ресторан «Вечерняя Москва» · 14:00–02:00'],
    ['tokyo', 'Заказ из «Токио»', 'Суши-бар «Токио» · 12:00–23:00'],
    ['tbilisi', 'Заказ из «Тбилиси»', 'Ресторан «Тбилиси» · 11:00–23:00'],
    ['green-garden', 'Заказ из «Зелёного сада»', 'Кафе «Зелёный сад» · 09:00–21:00']
  ];
  for (const network of [true, false]) {
    for (const [id, title, info] of restaurants) {
      const {page, context} = app(true, network ? 2 : null, network, id);
      const view = page.renderVals();
      assert.equal(view.hotelTitle, title);
      assert.equal(context.document.title, title);
      assert.equal(view.menuRestaurantOn, true);
      assert.equal(view.menuRestaurantInfo, info + ' · Доставка 20–30 мин · Заказ от 300 ₽');
      assert.equal(view.compactTitleOn, true);
      const back = new URL(view.networkHref, 'https://example.test/chain/');
      assert.equal(back.searchParams.get('hotel'), network ? '2' : null);
      assert.equal(back.searchParams.get('city'), 'moscow');
      assert.equal(back.searchParams.has('restaurant'), false);
      assert.equal(back.hash, '#room-service-title');
      assert.ok(view.menuSections.every(section => section.dishes.length > 0));
    }
  }
});

test('an absent or unknown restaurant retains the existing general menu', () => {
  for (const id of [null, 'missing-restaurant', '<script>alert(1)</script>']) {
    const {page} = app(true, 2, true, id);
    const view = page.renderVals();
    assert.equal(view.hotelTitle, 'Заказ еды в номер');
    assert.equal(view.menuRestaurantOn, false);
    assert.equal(view.menuRestaurantInfo, '');
    assert.equal(view.hotelBackLabel, 'Назад к услугам отеля');
  }
});

test('the same dish from different restaurant pages has independent cart quantities across reloads', () => {
  const storage = new Map();
  function restaurantPage(id) {
    const state = app(true, 2, true, id, storage);
    state.page.flyToCart = function () {};
    return state;
  }
  const firstDrink = state => state.page.renderVals().menuSections.find(section => section.id === 'drinks').dishes[0];
  let lobby = restaurantPage('lobby-bar');
  firstDrink(lobby).inc();
  let evening = restaurantPage('evening-moscow');
  assert.equal(firstDrink(evening).quantity, 0, 'another restaurant must start with an independent counter');
  firstDrink(evening).inc();
  firstDrink(evening).inc();
  assert.equal(firstDrink(evening).quantity, 2);
  assert.equal(evening.context.CAT.cart.total(), 750);
  lobby = restaurantPage('lobby-bar');
  assert.equal(firstDrink(lobby).quantity, 1);
  assert.equal(firstDrink(lobby).id, 'cappuccino');
  assert.equal(firstDrink(evening).id, 'evening-moscow:cappuccino');
  evening = restaurantPage('evening-moscow');
  firstDrink(evening).dec();
  firstDrink(evening).dec();
  assert.equal(firstDrink(evening).notInCart, true);
  assert.equal(restaurantPage('lobby-bar').context.CAT.cart.countOf('cappuccino'), 1);
});

test('all five restaurant menus register persistent dish identities and keep carts isolated by hotel', () => {
  const storage = new Map();
  for (const id of ['lobby-bar', 'evening-moscow', 'tokyo', 'tbilisi', 'green-garden']) {
    const {page} = app(true, 2, true, id, storage);
    page.flyToCart = function () {};
    page.renderVals().menuSections[0].dishes[0].inc();
  }
  const restored = app(true, 2, true, 'tokyo', storage);
  const cart = restored.context.CAT.cart;
  assert.deepEqual(Array.from(cart.lines(), line => line.id), ['cappuccino', 'evening-moscow:cappuccino', 'tokyo:cappuccino', 'tbilisi:cappuccino', 'green-garden:cappuccino']);
  assert.equal(cart.total(), 1250);
  assert.equal(restored.page.renderVals().menuSections[0].dishes[0].quantity, 1);
  assert.equal(app(true, 3, true, 'tokyo', storage).context.CAT.cart.count(), 0);
  assert.equal(app(true, null, false, 'tokyo', storage).context.CAT.cart.count(), 0);
});

test('restaurant menu cart link selects the current restaurant order', () => {
  const {page} = app(true, 2, true, 'tokyo');
  const url = new URL(page.renderVals().cartHref, 'https://example.test/chain/');
  assert.equal(url.searchParams.get('cartGroup'), 'room-service-tokyo');
  assert.equal(url.searchParams.get('hotel'), '2');
});

test('added-dish notification identifies the dish restaurant', () => {
  for (const [restaurant, dish, name] of [
    ['lobby-bar', 'cappuccino', 'Лобби-бар'],
    ['evening-moscow', 'evening-moscow:cappuccino', 'Ресторан «Вечерняя Москва»'],
    ['tokyo', 'tokyo:cappuccino', 'Суши-бар «Токио»']
  ]) {
    const {page} = app(true, 2, true, restaurant);
    page.state.toast = dish;
    const view = page.renderVals();
    assert.equal(view.toastOn, true);
    assert.equal(view.toast.meta, name + ' · 1 шт.');
  }
});

test('adding from a restaurant persists its active cart tab after another tab was selected', () => {
  const {context, page} = app(true, 2, true, 'tokyo');
  page.flyToCart = function () {};
  context.CAT.cart.add('cappuccino');
  const drink = () => page.renderVals().menuSections[0].dishes[0];
  drink().inc();
  context.P.cartPageVals(page, 'Desktop').cartTabs[0].pick();
  assert.equal(new URL(context.location.href).searchParams.get('cartGroup'), 'room-service');
  drink().inc();
  assert.equal(page.state.cartGroup, 'room-service-tokyo');
  assert.equal(new URL(context.location.href).searchParams.get('cartGroup'), 'room-service-tokyo');
  assert.equal(context.P.qs.get('cartGroup'), 'room-service-tokyo');
});

test('menu keeps its title and back navigation without a chain hotel, with photos on or off', () => {
  for (const network of [true, false]) {
    const {page} = app(true, null, network);
    for (const photo of [false, true]) {
      page.state.photo = photo;
      const view = page.renderVals();
      assert.equal(view.compactTitleOn, true, 'the menu must always provide its back navigation');
      assert.equal(view.hotelPage, true);
      assert.equal(view.hotelTitle, 'Заказ еды в номер');
      assert.equal(view.hotelBackLabel, 'Назад к услугам отеля');
      const back = new URL(view.networkHref, 'https://example.test/chain/');
      assert.equal(back.pathname, '/chain/MainDesktop.html');
      assert.equal(back.searchParams.has('hotel'), false);
      assert.equal(back.hash, '#room-service-title');
    }
  }
});

test('new menu dishes participate in the existing room-service cart', () => {
  const {context} = app();
  for (const section of ['drinks', 'salads', 'soups', 'hot', 'desserts']) {
    const dish = context.CAT.roomServiceDishes.find(d => d.menuSection === section);
    assert.ok(dish, section);
    assert.equal(dish.roomService, true);
    context.CAT.cart.add(dish.id, '', 1);
    assert.equal(context.CAT.cart.countOf(dish.id), 1);
  }
});

test('menu quantity controls update cards and return to add after removing the last portion', () => {
  const {context, page} = app();
  page.flyToCart = function () {};
  const card = () => page.renderVals().menuSections.find(s => s.id === 'soups').dishes[0];
  card().inc();
  assert.equal(card().quantity, 1);
  assert.equal(card().inCart, true);
  assert.equal(context.CAT.cart.total(), 420);
  card().inc();
  assert.equal(card().quantity, 2);
  card().dec();
  card().dec();
  assert.equal(card().quantity, 0);
  assert.equal(card().notInCart, true);
});

test('scroll selection follows the visible heading and reaches the last section', () => {
  const {context} = app();
  const active = context.P.roomServiceActiveSection;
  const sections = [{id:'drinks', top:-300}, {id:'salads', top:40}, {id:'soups', top:500}, {id:'hot', top:900}, {id:'desserts', top:1300}];
  assert.equal(active(sections, 60, false), 'salads');
  assert.equal(active(sections, 520, false), 'soups');
  assert.equal(active(sections, 60, true), 'desserts');
  assert.equal(active([{id:'drinks', top:100}], 60, false), 'drinks');
});

test('keyboard focus on menu grid controls uses native scrolling without carousel errors', () => {
  const {page} = app();
  const dish = page.renderVals().menuSections[0].dishes[0];
  const card = {closest() {return null;}};
  const control = {matches() {return true;}, closest() {return card;}};
  assert.doesNotThrow(() => dish.onFocus({currentTarget: control}));
});

test('menu keeps the photo preference enabled while its header always stays collapsed', () => {
  const {page} = app();
  page.state.photo = true;
  page.state.chainHeaderCollapsed = false;
  let view = page.renderVals();
  assert.equal(view.photoAria, 'true');
  assert.equal(view.hasPhoto, false);
  assert.equal(view.compactTitleOn, true);
  assert.ok(view.chainPageClass.includes('chain-hotel-page'));
  view.togglePhoto();
  view = page.renderVals();
  assert.equal(view.hasPhoto, false);
  view.togglePhoto();
  assert.equal(page.renderVals().photoAria, 'true');
  assert.equal(page.renderVals().hasPhoto, false);
  const home = app(false).page;
  home.state.photo = true;
  assert.equal(home.renderVals().hasPhoto, true, 'the hotel home still supports its expanded photo');
});

test('menu divider appears only while the shared list is scrolled', () => {
  const {page} = app();
  const attributes = new Map();
  const scroll = {scrollTop: 0, scrollHeight: 2000, clientHeight: 600, setAttribute(k,v) {attributes.set(k,v);}};
  const nav = {getBoundingClientRect() {return {bottom: 76};}};
  page.rootEl = {
    querySelector(selector) {return selector === '[data-main-scroll]' ? scroll : selector === '[data-menu-nav]' ? nav : null;},
    querySelectorAll() {return [];}
  };
  const view = page.renderVals();
  const event = {currentTarget: scroll};
  view.onScroll(event);
  assert.equal(attributes.get('data-menu-scrolled'), 'false');
  scroll.scrollTop = 100;
  view.onScroll(event);
  assert.equal(attributes.get('data-menu-scrolled'), 'true');
  scroll.scrollTop = 0;
  view.onScroll(event);
  assert.equal(attributes.get('data-menu-scrolled'), 'false');
});

