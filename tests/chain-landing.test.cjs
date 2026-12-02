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
        assert.equal(card.add, undefined);
        assert.equal(card.open, undefined);
        assert.equal(card.inCart, false);
      }
    }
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
