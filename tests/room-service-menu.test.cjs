const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../chain');

function app(menu = true, hotel = 2, network = true) {
  const search = (hotel ? '?hotel=' + hotel + '&' : '?') + 'ab=off&city=moscow';
  const storage = new Map();
  const context = {
    URL, URLSearchParams, innerWidth: 1440,
    location: {search, href: 'https://example.test/chain/' + (menu ? 'RoomService' : 'MainDesktop') + '.html' + search},
    ChainVersion: {enabled: true, networkEnabled: network, toggle() {}, toggleNetwork() {}},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)},
    addEventListener() {}, setTimeout() {}, clearTimeout() {},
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

