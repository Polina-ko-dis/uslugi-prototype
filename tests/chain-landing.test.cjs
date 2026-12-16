const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');

function app(search = '', storage = new Map(), network = true) {
  const context = {
    URL, URLSearchParams, location: {search, href: 'https://example.test/chain/MainDesktop.html' + search},
    ChainVersion: {enabled: true, networkEnabled: network, toggle() {}, toggleNetwork() {}},
    document: {body: {getAttribute() {return null;}}, documentElement: {classList: {add() {}}}},
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    addEventListener() {},
    history: {replaceState(_state, _title, href) {context.location.href = new URL(href, context.location.href).href;}},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['catalog.js', 'proto-logic.js', 'chain-landing.js']) {
    const filename = path.join(root, 'chain', file);
    if (fs.existsSync(filename)) vm.runInContext(fs.readFileSync(filename, 'utf8'), context);
  }
  return context;
}

function main(app, suffix) {
  assert.equal(typeof app.P.chainMain, 'function', 'chain landing behavior must be installed');
  const html = fs.readFileSync(path.join(root, 'chain', `Main${suffix}.html`), 'utf8');
  const match = html.match(/<script type="text\/x-dc-logic" data-dc="Main(?:Desktop|Tablet)?" data-props='([^']+)'>([\s\S]*?)<\/script>/);
  const props = Object.fromEntries(Object.entries(JSON.parse(match[1])).map(([k,v]) => [k, v.default]));
  const Class = vm.runInContext(`(function(){${match[2]};return Component;})()`, app);
  return new Class(props);
}

test('city filters show matching hotels, toggle off and retain hotel destinations', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?ab=off&pop=1');
    const page = main(state, suffix);
    const initial = page.renderVals();
    assert.ok(Array.isArray(initial.networkCityTabs), 'chain landing needs city filters');
    assert.deepEqual(Array.from(initial.networkCityTabs, tab => tab.label).slice(0, 4), ['Все', 'Казань', 'Москва', 'Санкт-Петербург']);
    assert.equal(initial.networkCityTabs[0].pressed, 'true');
    for (const label of ['Казань', 'Москва', 'Санкт-Петербург']) {
      page.renderVals().networkCityTabs.find(tab => tab.label === label).pick();
      const selected = page.renderVals();
      assert.equal(selected.networkCityTabs.find(tab => tab.label === label).pressed, 'true');
      assert.ok(selected.networkCollections.length > 0);
      assert.ok(selected.networkCollections.length < 4);
      for (const collection of selected.networkCollections) {
        assert.equal(collection.city, label);
        assert.ok(collection.address.startsWith(label + ','));
        assert.equal(new URL(collection.href, state.location.href).searchParams.get('hotel'), String(collection.id));
      }
      const restored = main(app(new URL(state.location.href).search), suffix).renderVals();
      assert.equal(restored.networkCityTabs.find(tab => tab.label === label).pressed, 'true', 'city survives reload and responsive navigation');
      page.renderVals().networkCityTabs.find(tab => tab.label === label).pick();
      assert.equal(page.renderVals().networkCollections.length, 4, 'repeating the selected city clears the filter');
    }
    page.renderVals().networkCityTabs[1].pick();
    page.renderVals().networkCityTabs[0].pick();
    assert.equal(page.renderVals().networkCollections.length, 4);
    assert.equal(new URL(state.location.href).searchParams.has('city'), false);
  }
});

test('additional demo cities show an empty result and switching back restores hotels', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const page = main(app('?ab=off&pop=1'), suffix);
    const extraCity = page.renderVals().networkCityPhotoTabs.find(tab => tab.label === 'Новосибирск');
    assert.ok(extraCity, 'overflow demo needs additional cities');
    extraCity.pick();
    assert.equal(page.renderVals().networkCityEmpty, true);
    assert.equal(page.renderVals().networkCollections.length, 0);
    page.renderVals().networkCityTabs.find(tab => tab.label === 'Москва').pick();
    assert.equal(page.renderVals().networkCityEmpty, false);
    assert.equal(page.renderVals().networkCollections.length, 1);
  }
});

test('city filters follow the photo hero visibility and retain the selected city', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const page = main(app('?ab=off&pop=1'), suffix);
    assert.equal(page.renderVals().networkCityHeroOn, true);
    assert.equal(page.renderVals().networkCityBelowOn, false);
    page.renderVals().networkCityTabs.find(tab => tab.label === 'Москва').pick();
    page.renderVals().togglePhoto();
    assert.equal(page.renderVals().networkCityHeroOn, false);
    assert.equal(page.renderVals().networkCityBelowOn, true);
    assert.equal(page.renderVals().networkCityTabs.find(tab => tab.label === 'Москва').pressed, 'true');
    page.renderVals().togglePhoto();
    assert.equal(page.renderVals().networkCityHeroOn, true);
    page.setState({scrolled: true});
    assert.equal(page.renderVals().networkCityHeroOn, false);
    assert.equal(page.renderVals().networkCityBelowOn, true);
    page.setState({scrolled: false});
    assert.equal(page.renderVals().networkCityHeroOn, true);
  }
});

test('unknown cities show all hotels and a hotel return link retains the city filter', () => {
  const values = main(app('?city=unknown'), 'Desktop').renderVals();
  assert.ok(Array.isArray(values.networkCityTabs), 'chain landing needs city filters');
  assert.equal(values.networkCollections.length, 4);
  assert.equal(values.networkCityTabs[0].pressed, 'true');
  const hotel = main(app('?hotel=3&city=moscow'), 'Desktop').renderVals();
  assert.equal(new URL(hotel.networkHref, 'https://example.test/chain/').searchParams.get('city'), 'moscow');
});

test('chain landing has four read-only hotel collections and no full service catalog', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?ab=off&pop=3');
    const values = main(state, suffix).renderVals();
    assert.equal(values.hotelTitle, 'Услуги сети отелей');
    assert.equal(values.mainOn, false);
    assert.equal(values.popTopOn, false);
    assert.equal(values.networkCollections.length, 4);
    for (const [index, collection] of values.networkCollections.entries()) {
      assert.equal(collection.title, 'Услуги отеля ' + (index + 1));
      assert.equal(new URL(collection.href, state.location.href).searchParams.get('hotel'), String(index + 1));
      assert.ok(collection.items.length > 0);
      for (const card of collection.items) {
        assert.equal(new URL(card.href, state.location.href).searchParams.get('hotel'), String(index + 1));
        assert.ok(card.id && state.CAT.byId[card.id]);
        assert.equal(new URL(card.href, state.location.href).searchParams.get('service'), card.id);
        assert.equal(new URL(card.href, state.location.href).searchParams.get('ab'), 'off');
        assert.equal(new URL(card.href, state.location.href).searchParams.get('pop'), '3');
        assert.equal(card.add, undefined);
        assert.equal(card.open, undefined);
        assert.equal(card.inCart, false);
      }
    }
  }
});

test('a collection service opens its modal on the hotel page and closes at its catalog card', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?hotel=3&service=sup&ab=off&pop=1');
    const page = main(state, suffix);
    const scrolls = [], focuses = [];
    const serviceLink = {isConnected: true, focus: options => focuses.push(['card', options])};
    const card = {
      getBoundingClientRect: () => ({top: 1000, height: 320}),
      querySelector: () => serviceLink
    };
    const scroller = {
      scrollTop: 0, clientHeight: 800,
      getBoundingClientRect: () => ({top: 0}),
      scrollTo(options) {scrolls.push(options); this.scrollTop = options.top;}
    };
    page.rootEl = {querySelector(selector) {
      if (selector === '[data-chain-service="sup"]') return card;
      if (selector === '[data-main-scroll]') return scroller;
      if (selector === 'header') return {getBoundingClientRect: () => ({bottom: 100})};
      if (selector === '[role="dialog"] button[aria-label="Закрыть"]') return {focus: () => focuses.push(['modal'])};
      return null;
    }};
    const before = {...page.state};
    page.componentDidMount();
    assert.equal(page.state.modal, 'sup');
    page.componentDidUpdate(page.props, before);
    assert.ok(scrolls.length > 0);
    assert.equal(focuses.at(-1)[0], 'modal');
    const opened = {...page.state};
    page.renderVals().m.close();
    page.componentDidUpdate(page.props, opened);
    assert.equal(page.state.modal, null);
    const closedURL = new URL(state.location.href);
    assert.equal(closedURL.searchParams.get('hotel'), '3');
    assert.equal(closedURL.searchParams.has('service'), false);
    assert.equal(closedURL.searchParams.get('focus'), 'sup');
    assert.equal(closedURL.searchParams.get('pop'), '1');
    assert.equal(focuses.at(-1)[0], 'card');
    const serviceCard = page.renderVals().items.find(item => item.id === 'sup');
    const closed = {...page.state};
    state.document.activeElement = serviceLink;
    serviceCard.open({preventDefault() {}});
    assert.equal(page.state.modal, 'sup');
    page.componentDidUpdate(page.props, closed);
    assert.equal(focuses.at(-1)[0], 'modal');
    const reopened = {...page.state};
    page.renderVals().m.onKey({key: 'Escape'});
    page.componentDidUpdate(page.props, reopened);
    assert.equal(page.state.modal, null);
    assert.equal(focuses.at(-1)[0], 'card', 'closing a reopened modal must restore its opener too');
  }
});

test('restoring service position does not reopen a closed modal', () => {
  const state = app('?hotel=2&focus=champagne&c=food');
  const page = main(state, 'Tablet');
  page.componentDidMount();
  assert.equal(page.state.modal, undefined);
  assert.equal(page.state.tab, null);
  assert.ok(page.renderVals().items.some(item => item.id === 'champagne'));
});

test('adding a deep-linked service closes its modal without losing hotel or card position', () => {
  const state = app('?hotel=4&service=breakfast&ab=off');
  const page = main(state, 'Desktop');
  const added = [];
  page.flyToCart = (_picture, id) => added.push(id);
  page.componentDidMount();
  const opened = {...page.state};
  page.renderVals().m.add();
  page.componentDidUpdate(page.props, opened);
  assert.deepEqual(added, ['breakfast']);
  assert.equal(page.state.modal, null);
  const url = new URL(state.location.href);
  assert.equal(url.searchParams.get('hotel'), '4');
  assert.equal(url.searchParams.get('focus'), 'breakfast');
  assert.equal(url.searchParams.has('service'), false);
});

test('service deep links cannot open modals on the landing, outside network mode or for unknown services', () => {
  for (const [search, network] of [
    ['?service=sup', true], ['?hotel=5&service=sup', true],
    ['?hotel=1&service=unknown', true], ['?hotel=1&service=constructor', true],
    ['?hotel=1&service=sup', false]
  ]) {
    const page = main(app(search, new Map(), network), 'Desktop');
    page.componentDidMount();
    assert.equal(page.renderVals().modalOn, false);
  }
});

test('hotel pages keep bookable services and identify their hotel with a return to the chain', () => {
  for (const id of [1,2,3,4]) {
    const state = app('?ab=off&pop=1&hotel=' + id);
    const values = main(state, 'Desktop').renderVals();
    assert.equal(values.hotelTitle, 'Услуги отеля ' + id);
    assert.equal(values.hotelPage, true);
    assert.equal(values.mainOn, true);
    assert.equal(new URL(values.networkHref, state.location.href).searchParams.has('hotel'), false);
    assert.equal(new URL(values.cartHref, state.location.href).searchParams.get('hotel'), String(id));
    assert.equal(typeof values.popItems[0].add, 'function');
  }
});

test('invalid hotel IDs remain on the chain landing', () => {
  for (const value of ['0','5','-1','1x','1.5']) {
    const state = app('?hotel=' + value);
    assert.equal(main(state, 'Desktop').renderVals().hotelTitle, 'Услуги сети отелей');
  }
});

test('hotel context survives service, cart and confirmation links', () => {
  const state = app('?hotel=3');
  for (const href of [state.P.home('Desktop'), state.P.svcHref('Desktop','breakfast','main'), state.P.cartVals('Desktop','main').cartHref]) {
    assert.equal(new URL(href, state.location.href).searchParams.get('hotel'), '3');
  }
  state.P.go('SuccessDesktop.html');
  assert.equal(new URL(state.location.href, 'https://example.test/chain/').searchParams.get('hotel'), '3');
});

test('bookings for one hotel do not appear in another hotel or the chain landing', () => {
  const storage = new Map();
  app('?hotel=1', storage).CAT.cart.add('breakfast', '07:30', 1);
  assert.equal(app('?hotel=1', storage).CAT.cart.count(), 1);
  assert.equal(app('?hotel=2', storage).CAT.cart.count(), 0);
  assert.equal(app('', storage).CAT.cart.count(), 0);
});

test('a saved hotel booking does not hide the hotel title and return link on initial page load', () => {
  const state = app('?hotel=2');
  state.CAT.cart.add('breakfast', '07:30', 1);
  assert.equal(main(state, 'Desktop').renderVals().photoOn, true);
});

test('adding a hotel service collapses the photo hero into the compact title while the photo switch stays on', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const source of ['card', 'modal']) {
      const state = app('?hotel=2&ab=off&pop=1');
      state.setTimeout = () => 0;
      state.clearTimeout = () => {};
      const page = main(state, suffix);
      assert.equal(page.renderVals().photoOn, true);
      if (source === 'modal') {
        page.openModal('breakfast');
        page.renderVals().m.add();
      } else {
        page.renderVals().popItems.find(card => card.id === 'breakfast').add();
      }
      assert.equal(state.CAT.cart.count(), 1);
      page.setState({flying: 0, scrolled: false});
      const compact = page.renderVals();
      assert.equal(compact.hasPhoto, false, suffix + ': ' + source);
      assert.equal(compact.photoOn, false);
      assert.equal(compact.compactTitleOn, true);
      assert.equal(compact.compactHeaderClass, 'chain-header--compact');
      assert.equal(compact.hotelTitle, 'Услуги отеля 2');
      assert.equal(compact.photoAria, 'true');
      assert.equal(new URL(compact.networkHref, state.location.href).searchParams.has('hotel'), false);
      compact.togglePhoto();
      assert.equal(page.renderVals().photoAria, 'false');
      page.renderVals().togglePhoto();
      assert.equal(page.renderVals().photoOn, true, 'explicitly turning photos back on expands the hero');
    }
  }
});

test('adding a service in single-hotel mode does not activate the chain compact header', () => {
  const state = app('?ab=off&pop=1', new Map(), false);
  state.setTimeout = () => 0;
  state.clearTimeout = () => {};
  const page = main(state, 'Tablet');
  page.renderVals().popItems[0].add();
  assert.equal(page.renderVals().photoOn, true);
  assert.equal(page.renderVals().compactTitleOn, false);
});

test('the photo demo setting survives switching between mobile, tablet and desktop', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?ab=off', new Map([['uslugi-chain-photo', '0']]));
    assert.equal(main(state, suffix).renderVals().hasPhoto, false);
  }
});

test('redesign single-hotel mode restores the bookable catalog without chain collections or a back link', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?hotel=2&ab=off&pop=1', new Map(), false);
    const values = main(state, suffix).renderVals();
    assert.equal(values.networkCollectionsOn, false);
    assert.equal(values.hotelPage, false);
    assert.equal(values.mainOn, true);
    assert.equal(values.hotelTitle, 'Услуги и сервисы');
    assert.equal(new URL(values.cartHref, state.location.href).searchParams.has('hotel'), false);
  }
});
