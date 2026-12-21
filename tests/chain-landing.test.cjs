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
    addEventListener() {}, setTimeout() {return 0;}, clearTimeout() {},
    history: {replaceState(_state, _title, href) {context.location.href = new URL(href, context.location.href).href;}},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['catalog.js', 'proto-logic.js', 'chain-landing.js', 'cart-delivery.js']) {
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

test('collapsed cart shows a total only for one checkout group and restores it after removal', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const [ids, showTotal] of [
      [['cappuccino', 'iced-coffee'], true],
      [['breakfast', 'bike'], true],
      [['cappuccino', 'breakfast'], false],
      [['cappuccino', 'evening-moscow:cappuccino'], false]
    ]) {
      const state = app('?hotel=1&ab=off');
      const page = main(state, suffix);
      for (const id of ids) state.CAT.cart.add(id);
      const view = page.renderVals();
      assert.equal(view.cartShowTotal, showTotal, `${suffix}: ${ids}`);
      assert.equal(view.cartCount, 2);
      assert.equal(view.cartLabel, '2 услуги');
      assert.equal(view.cartAria, 'Корзина: 2 услуги' + (showTotal ? ' на ' + state.CAT.money(state.CAT.cart.total()) : ''));
      assert.ok(state.CAT.cart.total() > 0, 'hiding the summary never changes checkout amounts');
      state.CAT.cart.setCount(state.CAT.cart.lines().find(line => line.id === ids[1]).key, 0);
      assert.equal(page.renderVals().cartShowTotal, true);
      assert.equal(page.renderVals().cartAria, 'Корзина: 1 услуга на ' + state.CAT.money(state.CAT.cart.total()));
    }
  }
});

test('sidebar cart appears only after the first item on eligible hotel storefronts', () => {
  for (const [suffix, search, network, expected] of [
    ['Tablet', '?hotel=1', true, true], ['Desktop', '?hotel=2', true, true],
    ['Desktop', '?ab=off', false, true], ['', '?hotel=1', true, false],
    ['Desktop', '', true, false], ['Desktop', '?hotel=5', true, false],
    ['Desktop', '?hotel=1&err=tech', true, false]
  ]) {
    const state = app(search, new Map(), network);
    const page = main(state, suffix);
    const view = page.renderVals();
    assert.equal(view.sidebarCartOn, false, 'an empty cart has no column');
    assert.equal(view.sidebarLayoutClass, '');
    state.CAT.cart.add('caprese');
    assert.equal(page.renderVals().sidebarCartOn, expected, `${suffix}: ${search}`);
    if (expected) {
      assert.equal(page.renderVals().sideCart.empty, false);
      assert.equal(page.renderVals().sideCart.showCartTabs, false);
    }
  }
});

test('persistent cart reuses live cart groups, delivery details and independent checkout', () => {
  for (const suffix of ['Tablet', 'Desktop']) {
    const state = app('?hotel=1');
    const page = main(state, suffix);
    const cart = () => page.renderVals().sideCart;
    assert.ok(cart(), 'sidebar uses the shared cart view');
    state.CAT.cart.add('caprese');
    state.CAT.cart.add('breakfast');
    assert.equal(cart().cartTabs.length, 2);
    assert.equal(cart().activeGroups[0].total, state.CAT.money(590));
    cart().activeGroups[0].book();
    assert.equal(cart().showCart, true);
    assert.equal(cart().deliveryOpen, true);
    assert.equal(state.CAT.cart.lastOrder(), null);
    cart().closeDelivery();
    for (const group of cart().groups) for (const item of group.items) item.remove();
    assert.equal(cart().empty, true);
    assert.equal(page.renderVals().sidebarCartOn, false);
    state.CAT.cart.add('caprese');
    state.CAT.cart.add('breakfast');
    cart().activeGroups[0].book();
    cart().onDeliveryRoom({target: {value: '305'}});
    cart().onDeliveryName({target: {value: 'Гость Тестовый'}});
    cart().onDeliveryPhone({target: {value: '+7 (999) 000-00-01'}});
    cart().onDeliveryConsent({target: {checked: true}});
    assert.equal(cart().saveDelivery({preventDefault() {}}), true);
    assert.equal(state.CAT.cart.lastOrder(), null);
    assert.equal(state.CAT.cart.countOf('caprese'), 1);
    assert.equal(cart().hasDeliveryDetails, true);
    assert.equal(cart().activeGroups[0].bookLabel, 'Перейти к оплате');
    cart().activeGroups[0].book();
    assert.equal(state.CAT.cart.countOf('caprese'), 0);
    assert.equal(state.CAT.cart.countOf('breakfast'), 1);
    assert.match(state.location.href, new RegExp('Success' + suffix + '\\.html'));
  }
});

test('room-service first-add animation lands on the visible sidebar instead of the hidden cart pill', () => {
  for (const suffix of ['Tablet', 'Desktop']) {
    const state = app('?hotel=1', new Map([['uslugi-chain-room-service-mode', '1']]));
    const page = main(state, suffix);
    const frames = [], ghosts = [];
    const bounds = {left: 0, top: 0, width: 1440, height: 900};
    state.performance = {now: () => 0};
    state.requestAnimationFrame = callback => frames.push(callback);
    state.document.createElement = () => ({style: {}, setAttribute() {}, remove() {}});
    const sidebar = {getClientRects: () => [{}], hasAttribute: name => name === 'data-cart-sidebar-anchor',
      getBoundingClientRect: () => ({left: 1100, top: 32, width: 100, height: 32})};
    const pill = {hasAttribute: name => name === 'data-cart-pill',
      getBoundingClientRect: () => ({left: 0, top: 0, width: 0, height: 0})};
    page.rootEl = {offsetWidth: 1440, getBoundingClientRect: () => bounds, appendChild: ghost => ghosts.push(ghost),
      querySelector: selector => selector === '[data-cart-sidebar-anchor]' ? sidebar : selector === '[data-cart-pill]' ? pill : null};
    const picture = {getBoundingClientRect: () => ({left: 20, top: 100, width: 200, height: 140})};
    page.renderVals().roomServiceDishes[0].inc({detail: 1, preventDefault() {}, stopPropagation() {},
      currentTarget: {closest: () => ({querySelector: () => picture})}});
    frames.shift()(720);
    const position = ghosts[0].style.transform.match(/translate\(([-\d.]+)px,([-\d.]+)px\)/);
    assert.ok(Math.abs(Number(position[1]) + 20 - 1150) < .001);
    assert.ok(Math.abs(Number(position[2]) + 20 - 48) < .001);
    assert.equal(state.CAT.cart.countOf('cappuccino'), 1);
  }
});

test('a wide first service addition shows the sidebar before its image lands and never adds twice', () => {
  for (const suffix of ['Tablet', 'Desktop']) for (const width of [1023, 1024]) for (const source of ['card', 'modal']) {
    const state = app('?hotel=1');
    state.innerWidth = width;
    const page = main(state, suffix);
    const frames = [];
    state.performance = {now: () => 0};
    state.requestAnimationFrame = callback => frames.push(callback);
    state.document.createElement = () => ({style: {}, setAttribute() {}, remove() {}});
    const picture = {getBoundingClientRect: () => ({left: 20, top: 100, width: 200, height: 140})};
    page.rootEl = {offsetWidth: 1440, getBoundingClientRect: () => ({left: 0, top: 0, width: 1440, height: 900}),
      appendChild() {}, querySelector: selector => selector === '[data-modal-img]' ? picture : null};
    if (source === 'modal') {
      page.openModal('breakfast');
      page.renderVals().m.add();
    } else page.renderVals().items.find(item => item.id === 'breakfast').add({currentTarget: {closest: () => ({querySelector: () => picture})}});
    assert.equal(state.CAT.cart.count(), width >= 1024 ? 1 : 0, `${suffix}, ${width}, ${source}`);
    if (width >= 1024) assert.equal(page.renderVals().sidebarCartOn, true);
    assert.equal(frames.length, 1);
    frames.shift()(720);
    assert.equal(state.CAT.cart.countOf('breakfast'), 1);
    assert.equal(page.renderVals().toast.price, '1\u00a0200\u00a0₽');
    assert.ok(page.renderVals().toast.meta, 'the narrow notification still has service details');
  }
});

test('room service belongs to hotel home pages, including single-hotel mode', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const [search, network, visible] of [
      ['?hotel=2&ab=off', true, true],
      ['?ab=off', false, true],
      ['?ab=off', true, false],
      ['?hotel=5&ab=off', true, false],
      ['?hotel=2&err=tech', true, false]
    ]) {
      const page = main(app(search, new Map(), network), suffix);
      assert.equal(page.renderVals().roomServiceOn, visible, `${suffix}: ${search}, network=${network}`);
    }
  }
});

test('room service can be turned off and restored without hiding the hotel catalog', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const network of [true, false]) {
      const page = main(app('?hotel=2&ab=off', new Map(), network), suffix);
      assert.equal(typeof page.renderVals().onRoomServiceMode, 'function', 'room service selector must work');
      page.renderVals().onRoomServiceMode({target: {value: 'none'}});
      let values = page.renderVals();
      assert.equal(values.roomServiceMode, 'none');
      assert.equal(values.roomServiceOn, false);
      assert.equal(values.roomServiceRestaurants.length, 0);
      assert.equal(values.mainOn, true);
      assert.ok(values.items.length > 0);
      values.onRoomServiceMode({target: {value: '2'}});
      values = page.renderVals();
      assert.equal(values.roomServiceOn, true);
      assert.equal(values.roomServiceRestaurants.length, 2);
    }
  }
});

test('room service preference survives reloads and responsive page changes', () => {
  const storage = new Map();
  const desktop = main(app('?hotel=1&ab=off', storage), 'Desktop');
  assert.equal(typeof desktop.renderVals().onRoomServiceMode, 'function', 'room service selector must work');
  desktop.renderVals().onRoomServiceMode({target: {value: 'none'}});
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const restored = main(app('?hotel=1&ab=off', storage), suffix).renderVals();
    assert.equal(restored.roomServiceMode, 'none');
    assert.equal(restored.roomServiceOn, false);
  }
  const mobile = main(app('?hotel=1&ab=off', storage), '');
  mobile.renderVals().onRoomServiceMode({target: {value: '2'}});
  assert.equal(main(app('?hotel=1&ab=off', storage), 'Desktop').renderVals().roomServiceOn, true);
});

test('three-plus mode shows five restaurants and survives responsive navigation', () => {
  const storage = new Map();
  const desktop = main(app('?hotel=1&ab=off', storage), 'Desktop');
  desktop.renderVals().onRoomServiceMode({target: {value: '3-plus'}});
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const page = main(app('?hotel=1&ab=off', storage), suffix);
    const values = page.renderVals();
    assert.equal(values.roomServiceMode, '3-plus');
    assert.equal(values.roomServiceRestaurants.length, 5);
    assert.equal(new Set(values.roomServiceRestaurants.map(card => card.id)).size, 5);
    for (const card of values.roomServiceRestaurants) {
      assert.match(card.hours, /^\d{2}:\d{2}–\d{2}:\d{2}$/);
      assert.ok(card.name && card.description && card.photoAlt);
      assert.ok(fs.existsSync(path.join(root, 'chain', card.photo)), card.photo);
    }
    assert.deepEqual(Array.from(values.roomServiceRestaurants, card => card.indicators.length), [4, 4, 0, 0, 0]);
    values.onRoomServiceMode({target: {value: '2'}});
    assert.equal(page.renderVals().roomServiceRestaurants.length, 2);
    assert.equal(page.renderVals().roomServiceRestaurants[0].name, 'Лобби-бар');
    page.renderVals().onRoomServiceMode({target: {value: '3-plus'}});
  }
  desktop.renderVals().onRoomServiceMode({target: {value: 'none'}});
  assert.equal(desktop.renderVals().roomServiceOn, false);
  assert.equal(desktop.renderVals().roomServiceRestaurants.length, 0);
});

test('restaurant galleries retain their selected photos when changing restaurant count', () => {
  const page = main(app('?hotel=1&ab=off'), 'Desktop');
  page.renderVals().onRoomServiceMode({target: {value: '2'}});
  page.renderVals().roomServiceRestaurants[1].indicators[2].pick({stopPropagation() {}});
  page.renderVals().onRoomServiceMode({target: {value: '3-plus'}});
  assert.equal(page.renderVals().roomServiceRestaurants.length, 5);
  assert.equal(page.renderVals().roomServiceRestaurants[1].photoNumber, 3);
  page.renderVals().onRoomServiceMode({target: {value: '2'}});
  assert.equal(page.renderVals().roomServiceRestaurants[1].photoNumber, 3);
});

test('one-restaurant mode persists and shows a priced Lobby Bar dish collection', () => {
  for (const network of [true, false]) {
    const storage = new Map();
    main(app('?hotel=1&ab=off', storage, network), 'Desktop').renderVals().onRoomServiceMode({target: {value: '1'}});
    for (const suffix of ['', 'Tablet', 'Desktop']) {
      const state = app('?hotel=1&ab=off', storage, network);
      const values = main(state, suffix).renderVals();
      assert.equal(values.roomServiceMode, '1');
      assert.equal(values.roomServiceSingleOn, true);
      assert.equal(values.roomServiceRestaurantsOn, false);
      assert.equal(values.roomServiceRestaurants.length, 0);
      assert.match(values.roomServiceSubtitle, /Лобби-бар/);
      assert.match(values.roomServiceSubtitle, /08:00.*22:00/);
      assert.equal(values.roomServiceDishes.length, 5);
      assert.equal(new Set(values.roomServiceDishes.map(dish => dish.id)).size, 5);
      for (const dish of values.roomServiceDishes) {
        assert.ok(dish.name && dish.photoAlt && dish.price > 0);
        assert.equal(dish.priceLabel, state.CAT.money(dish.price));
        assert.ok(dish.photo.startsWith('assets/room-service/lobby-bar/'));
        assert.ok(fs.existsSync(path.join(root, 'chain', dish.photo)), dish.photo);
      }
    }
  }
});

test('switching restaurant modes never mixes dish and restaurant collections', () => {
  const page = main(app('?hotel=1&ab=off'), 'Tablet');
  for (const [mode, dishes, restaurants] of [['1', 5, 0], ['2', 0, 2], ['3-plus', 0, 5], ['none', 0, 0], ['1', 5, 0]]) {
    page.renderVals().onRoomServiceMode({target: {value: mode}});
    const values = page.renderVals();
    assert.equal(values.roomServiceMode, mode);
    assert.equal(values.roomServiceDishes?.length, dishes);
    assert.equal(values.roomServiceRestaurants.length, restaurants);
    assert.equal(values.roomServiceSingleOn, mode === '1');
    assert.equal(values.roomServiceRestaurantsOn, restaurants > 0);
  }
});

test('single-restaurant dishes stay hidden on chain landing and error pages', () => {
  for (const search of ['?ab=off', '?hotel=5&ab=off', '?hotel=1&err=tech']) {
    const storage = new Map([['uslugi-chain-room-service-mode', '1']]);
    const values = main(app(search, storage), 'Desktop').renderVals();
    assert.equal(values.roomServiceSingleOn, false);
    assert.equal(values.roomServiceDishes?.length, 0);
  }
  const page = main(app('?hotel=1&ab=off', new Map([['uslugi-chain-room-service-mode', '1']])), 'Tablet');
  page.setState({screen: 'popular'});
  assert.equal(page.renderVals().roomServiceSingleOn, false);
  assert.equal(page.renderVals().roomServiceDishes.length, 0);
  page.setState({screen: 'main'});
  assert.equal(page.renderVals().roomServiceDishes.length, 5);
});

test('single-restaurant coffee opens settings and all-menu action stays on the page', () => {
  const state = app('?hotel=1&ab=off');
  const page = main(state, 'Tablet');
  page.renderVals().onRoomServiceMode({target: {value: '1'}});
  let values = page.renderVals();
  assert.equal(typeof values.roomServiceAll, 'function');
  const href = state.location.href;
  let prevented = false;
  values.roomServiceDishes[0].open({preventDefault() {prevented = true;}});
  assert.equal(prevented, true);
  assert.equal(page.renderVals().coffeeOn, true);
  assert.equal(state.CAT.cart.count(), 0);
  values = page.renderVals();
  values.roomServiceAll();
  assert.match(page.renderVals().roomServiceStatus, /Лобби-бар.*меню скоро появится/);
  assert.equal(state.location.href, href);
  assert.equal(page.renderVals().mainOn, true);
});

test('room-service add and stepper update the shared cart immediately and return to add at zero', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?hotel=1&ab=off', new Map([['uslugi-chain-room-service-mode', '1']]));
    const page = main(state, suffix);
    const dish = () => page.renderVals().roomServiceDishes[0];
    assert.equal(dish().inCart, false);
    assert.equal(typeof dish().inc, 'function');
    const increment = dish().inc;
    increment();
    assert.equal(state.CAT.cart.countOf('cappuccino'), 1);
    assert.equal(dish().inCart, true);
    assert.equal(dish().totalLabel, state.CAT.money(250));
    increment();
    assert.equal(dish().quantity, 2, 'a stale callback must still increment the current cart quantity');
    assert.equal(dish().totalLabel, state.CAT.money(500));
    assert.equal(page.renderVals().hasCart, true);
    assert.equal(page.renderVals().cartCount, 2);
    assert.equal(page.renderVals().cartTotal, state.CAT.money(500));
    dish().dec();
    assert.equal(dish().quantity, 1);
    dish().dec();
    assert.equal(dish().inCart, false);
    assert.equal(page.renderVals().hasCart, false);
    assert.equal(state.CAT.cart.total(), 0);
    dish().dec();
    assert.equal(state.CAT.cart.count(), 0);
  }
});

test('room-service first additions animate without delaying or duplicating cart updates; quantity changes do not animate', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?hotel=1&ab=off', new Map([['uslugi-chain-room-service-mode', '1']]));
    const page = main(state, suffix);
    const frames = [], ghosts = [];
    const bounds = {left: 0, top: 0, width: 600, height: 800};
    state.performance = {now: () => 0};
    state.requestAnimationFrame = callback => frames.push(callback);
    state.setTimeout = () => 0;
    state.clearTimeout = () => {};
    state.document.createElement = () => {
      const ghost = {style: {}, setAttribute() {}, remove() {this.removed = true;}};
      return ghost;
    };
    page.rootEl = {
      offsetWidth: 600, offsetHeight: 800, getBoundingClientRect: () => bounds,
      querySelector: () => null, appendChild: ghost => ghosts.push(ghost)
    };
    const picture = {getBoundingClientRect: () => ({left: 20, top: 100, width: 200, height: 140})};
    const event = {
      detail: 1, preventDefault() {}, stopPropagation() {},
      currentTarget: {closest: () => ({querySelector: () => picture})}
    };
    const increment = page.renderVals().roomServiceDishes[0].inc;
    increment(event);
    assert.equal(state.CAT.cart.countOf('cappuccino'), 1, 'cart updates before the animation lands');
    assert.equal(ghosts.length, 1, 'first addition creates the existing flying image');
    increment(event);
    assert.equal(state.CAT.cart.countOf('cappuccino'), 2);
    assert.equal(ghosts.length, 1, 'incrementing during the first flight does not start another flight');
    frames.shift()(720);
    assert.equal(ghosts[0].removed, true);
    assert.equal(state.CAT.cart.countOf('cappuccino'), 2, 'landing must not add another copy');
    assert.equal(page.state.pop, 1);
    increment(event);
    assert.equal(state.CAT.cart.total(), 750);
    assert.equal(ghosts.length, 1);
    assert.equal(page.state.pop, 1, 'quantity changes do not animate the cart pill either');
    for (let i = 0; i < 3; i++) page.renderVals().roomServiceDishes[0].dec(event);
    increment(event);
    assert.equal(state.CAT.cart.countOf('cappuccino'), 1);
    assert.equal(ghosts.length, 2, 'adding again after removal is a first addition');
  }
});

test('room-service additions show the existing cart notification with dish details and close without changing quantity', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const state = app('?hotel=1&ab=off', new Map([['uslugi-chain-room-service-mode', '1']]));
    const page = main(state, suffix);
    let expire;
    state.setTimeout = (callback, delay) => {if (delay === 3000) expire = callback; return 1;};
    for (const dish of state.CAT.roomServiceDishes.filter(item => !item.menuOnly)) {
      page.renderVals().roomServiceDishes.find(item => item.id === dish.id).inc();
      let view = page.renderVals();
      assert.equal(view.toastOn, true, `${suffix}: ${dish.id} notification must appear`);
      assert.equal(view.toast.name, dish.name);
      assert.equal(view.toast.price, state.CAT.money(dish.price));
      assert.match(view.toast.meta, /Лобби-бар/);
      assert.ok(view.toast.thumb.includes(dish.img));
      view.closeToast();
      assert.equal(page.renderVals().toastOn, false);
      assert.equal(state.CAT.cart.countOf(dish.id), 1);
      page.renderVals().roomServiceDishes.find(item => item.id === dish.id).inc();
      assert.equal(page.renderVals().toastOn, false, 'quantity changes do not reopen the notification');
    }
    page.renderVals().items.find(item => item.id === 'breakfast').add();
    assert.equal(page.renderVals().toastOn, true, 'ordinary services still show their notification');
    assert.equal(page.renderVals().toast.name, state.CAT.byId.breakfast.name);
    expire();
    assert.equal(page.renderVals().toastOn, false, 'the existing automatic dismissal remains active');
  }
});

test('keyboard focus moves to minus when the room-service plus becomes disabled at the quantity limit', () => {
  const state = app('?hotel=1&ab=off', new Map([['uslugi-chain-room-service-mode', '1']]));
  const page = main(state, 'Desktop');
  const increment = page.renderVals().roomServiceDishes[0].inc;
  for (let i = 0; i < 8; i++) increment();
  let focused = '';
  page.rootEl = {querySelector(selector) {return {focus() {focused = selector;}};}};
  increment({detail: 0, preventDefault() {}, stopPropagation() {}});
  page.componentDidUpdate(page.props, {...page.state});
  assert.match(focused, /data-room-dish="cappuccino"/);
  assert.match(focused, /data-dish-action="dec"/);
});

test('all room-service dishes persist into cart pages, remain hotel-specific and obey the shared quantity cap', () => {
  const storage = new Map([['uslugi-chain-room-service-mode', '1']]);
  const state = app('?hotel=1&ab=off', storage);
  const page = main(state, 'Desktop');
  for (const dish of page.renderVals().roomServiceDishes) {
    assert.equal(typeof dish.inc, 'function');
    dish.inc();
  }
  const increment = page.renderVals().roomServiceDishes[0].inc;
  for (let i = 0; i < 12; i++) increment();
  assert.equal(page.renderVals().roomServiceDishes[0].quantity, 9);
  assert.equal(page.renderVals().roomServiceDishes[0].atLimit, true);
  state.CAT.cart.add('breakfast');
  assert.equal(page.renderVals().cartCount, 14);
  const expectedTotal = 9 * 250 + 300 + 590 + 550 + 220 + 1200;
  assert.equal(page.renderVals().cartTotal, state.CAT.money(expectedTotal));
  const restored = app('?hotel=1&ab=off', storage);
  const restoredPage = main(restored, 'Tablet');
  assert.equal(restoredPage.renderVals().roomServiceDishes[0].quantity, 9);
  assert.equal(restored.CAT.cart.total(), expectedTotal);
  const cart = restored.P.cartPageVals({}, 'Tablet');
  assert.equal(cart.items.length, 6);
  assert.equal(cart.items[0].name, 'Капучино × 9');
  assert.equal(cart.items[0].sum, restored.CAT.money(2250));
  assert.match(cart.items[0].thumb, /assets\/room-service\/lobby-bar\/coffee.png/);
  cart.items[0].remove();
  assert.equal(restoredPage.renderVals().roomServiceDishes[0].inCart, false);
  restored.CAT.cart.placeOrder();
  const order = restored.P.successVals({}, 'Tablet');
  assert.equal(order.orderLines.length, 5);
  assert.equal(order.orderLines[0].name, 'Холодный кофе');
  assert.equal(order.orderLines[0].price, '300');
  assert.match(order.orderLines[0].img, /room-service\/lobby-bar\/iced-drink.png/);
  assert.equal(main(app('?hotel=2&ab=off', storage), '').renderVals().cartCount, 0);
  assert.equal(main(app('?ab=off', storage, false), '').renderVals().cartCount, 0);
  assert.ok(!page.renderVals().items.some(item => item.id === 'cappuccino'));
});

test('room-service meals are excluded from the general and popular catalogs in every restaurant mode', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const network of [true, false]) {
      const page = main(app('?hotel=1&ab=off', new Map(), network), suffix);
      for (const mode of ['none', '1', '2', '3-plus']) {
        page.renderVals().onRoomServiceMode({target: {value: mode}});
        const values = page.renderVals();
        for (const cards of [values.items, values.popItems]) {
          assert.ok(!cards.some(card => ['room-breakfast', 'kids-menu'].includes(card.id)));
        }
        assert.ok(values.items.some(card => card.id === 'breakfast'));
        assert.ok(values.items.some(card => card.id === 'chef-dinner'));
        assert.ok(values.popCount.startsWith(values.popItems.length + ' '));
      }
    }
  }
});

test('catalog search and food filters do not expose removed room-service meals or an empty room-delivery filter', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const page = main(app('?hotel=1&ab=off'), suffix);
    for (const query of ['Завтрак в номер', 'Детское меню']) {
      page.setState({query});
      assert.equal(page.renderVals().items.length, 0);
      assert.equal(page.renderVals().noResults, true);
    }
    page.setState({query: '', tab: 'food'});
    const values = page.renderVals();
    assert.deepEqual(Array.from(values.items, card => card.id), ['breakfast', 'chef-dinner']);
    assert.ok(!values.subs.some(filter => filter.label === 'В номер'));
  }
});

test('chain hotel collections and the full popular screen omit room-service meals', () => {
  const landing = main(app('?ab=off'), 'Desktop').renderVals();
  for (const collection of landing.networkCollections) {
    assert.ok(!collection.items.some(card => ['room-breakfast', 'kids-menu'].includes(card.id)));
  }
  const page = main(app('?hotel=1&ab=off'), 'Tablet');
  page.setState({screen: 'popular'});
  assert.equal(page.renderVals().popScreenOn, true);
  assert.ok(!page.renderVals().popItems.some(card => ['room-breakfast', 'kids-menu'].includes(card.id)));
});

test('home collection switch hides popular services in every layout without hiding room service or the catalog', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const network of [true, false]) {
      for (const layout of ['1', '2', '3']) {
        const page = main(app('?hotel=1&ab=off&pop=' + layout, new Map([['uslugi-chain-popular-collection', '1']]), network), suffix);
        let values = page.renderVals();
        assert.equal(values.popularCollectionAria, 'true');
        assert.equal(layout === '1' ? values.popTopOn : values.popInOn, true);
        const originalItems = Array.from(values.items, item => item.id);
        values.openDemoSettings();
        page.renderVals().togglePopularCollection();
        values = page.renderVals();
        assert.equal(values.popularCollectionAria, 'false');
        assert.equal(values.popTopOn, false);
        assert.equal(values.popInOn, false);
        assert.equal(values.mainOn, true);
        assert.equal(values.roomServiceOn, true);
        assert.equal(values.demoSettingsOpen, true);
        assert.deepEqual(Array.from(values.items, item => item.id), originalItems);
        values.togglePopularCollection();
        values = page.renderVals();
        assert.equal(values.popularCollectionAria, 'true');
        assert.equal(layout === '1' ? values.popTopOn : values.popInOn, true);
      }
    }
  }
});

test('home collection preference persists across reloads, hotels and responsive pages independently of layout', () => {
  const storage = new Map([['uslugi-chain-popular-collection', '1']]);
  const page = main(app('?hotel=1&ab=off&pop=1', storage), 'Desktop');
  assert.equal(typeof page.renderVals().togglePopularCollection, 'function');
  page.renderVals().togglePopularCollection();
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const layout of ['1', '2', '3']) {
      const restored = main(app('?hotel=2&ab=off&pop=' + layout, storage), suffix);
      const values = restored.renderVals();
      assert.equal(values.popularCollectionAria, 'false');
      assert.equal(values.popTopOn, false);
      assert.equal(values.popInOn, false);
    }
  }
  const restored = main(app('?hotel=2&ab=off&pop=1', storage), '');
  restored.renderVals().togglePopularCollection();
  assert.equal(main(app('?hotel=1&ab=off&pop=1', storage), 'Tablet').renderVals().popTopOn, true);
});

test('disabled home collection does not affect chain collections or the full popular-services screen', () => {
  const storage = new Map([['uslugi-chain-popular-collection', '0']]);
  const landing = main(app('?ab=off', storage), 'Desktop').renderVals();
  assert.equal(landing.networkCollectionsOn, true);
  assert.equal(landing.networkCollections.length, 4);
  const page = main(app('?hotel=1&ab=off&pop=1', storage), 'Tablet');
  assert.equal(page.renderVals().popularCollectionAria, 'false');
  page.setState({screen: 'popular'});
  assert.equal(page.renderVals().popScreenOn, true);
  page.setState({screen: 'main'});
  assert.equal(page.renderVals().popTopOn, false);
});

test('prototype settings open in a modal and closing preserves applied settings', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    const page = main(app('?hotel=1&ab=off'), suffix);
    let values = page.renderVals();
    assert.equal(values.demoSettingsOpen, false);
    values.openDemoSettings();
    values = page.renderVals();
    assert.equal(values.demoSettingsOpen, true);
    values.onRoomServiceMode({target: {value: 'none'}});
    assert.equal(page.renderVals().demoSettingsOpen, true);
    page.renderVals().closeDemoSettings();
    values = page.renderVals();
    assert.equal(values.demoSettingsOpen, false);
    assert.equal(values.roomServiceMode, 'none');
    assert.equal(values.roomServiceOn, false);
    values.openDemoSettings();
    assert.equal(page.renderVals().roomServiceMode, 'none');
  }
});

test('prototype settings close on cancellation or backdrop, not on clicks inside the dialog', () => {
  const page = main(app('?hotel=1&ab=off'), 'Desktop');
  assert.equal(typeof page.renderVals().openDemoSettings, 'function', 'settings dialog must be available');
  page.renderVals().openDemoSettings();
  const dialog = {};
  page.renderVals().onDemoSettingsBackdrop({target: {}, currentTarget: dialog, preventDefault() {}});
  assert.equal(page.renderVals().demoSettingsOpen, true);
  page.renderVals().onDemoSettingsBackdrop({target: dialog, currentTarget: dialog, preventDefault() {}});
  assert.equal(page.renderVals().demoSettingsOpen, false);
  page.renderVals().openDemoSettings();
  page.renderVals().closeDemoSettings({preventDefault() {}});
  assert.equal(page.renderVals().demoSettingsOpen, false);
});

test('restaurant galleries switch independently through photo indicators', () => {
  const page = main(app('?hotel=1&ab=off'), 'Desktop');
  page.renderVals().onRoomServiceMode({target: {value: '2'}});
  let cards = page.renderVals().roomServiceRestaurants;
  assert.ok(cards, 'hotel home must offer restaurant galleries');
  const stop = {stopPropagation() {}};
  const firstCover = cards[0].photo;
  const secondCover = cards[1].photo;
  cards[0].indicators[1].pick(stop);
  cards = page.renderVals().roomServiceRestaurants;
  assert.notEqual(cards[0].photo, firstCover);
  assert.equal(cards[1].photo, secondCover);
  cards[0].indicators[0].pick(stop);
  cards = page.renderVals().roomServiceRestaurants;
  assert.equal(cards[0].photo, firstCover);
  cards[1].indicators[3].pick(stop);
  cards = page.renderVals().roomServiceRestaurants;
  assert.equal(cards[1].photoNumber, 4);
  cards[1].indicators[0].pick(stop);
  assert.equal(page.renderVals().roomServiceRestaurants[1].photo, secondCover);
});

test('restaurant cards support keyboard activation and gallery navigation in both modes', () => {
  for (const mode of ['2', '3-plus']) {
    const state = app('?hotel=1&ab=off');
    const page = main(state, 'Desktop');
    page.renderVals().onRoomServiceMode({target: {value: mode}});
    const card = page.renderVals().roomServiceRestaurants[0];
    const target = {closest() {return null;}};
    card.onKey({key: 'ArrowRight', target, currentTarget: target, preventDefault() {}, stopPropagation() {}});
    assert.equal(page.renderVals().roomServiceRestaurants[0].photoNumber, 2);
    assert.equal(page.renderVals().roomServiceStatus, '');
    card.onKey({key: 'Enter', target, currentTarget: target, preventDefault() {}});
    const destination = new URL(state.location.href, 'https://example.test/chain/');
    assert.equal(destination.pathname, '/chain/RoomService.html');
    assert.equal(destination.searchParams.get('restaurant'), 'lobby-bar');
  }
});

test('every restaurant opens its menu and preserves hotel, city and display context', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const network of [true, false]) {
      for (const mode of ['2', '3-plus']) {
        const ids = ['lobby-bar', 'evening-moscow', 'tokyo', 'tbilisi', 'green-garden'].slice(0, mode === '2' ? 2 : 5);
        ids.forEach((id, index) => {
          const state = app('?hotel=2&city=moscow&ab=off&pop=1', new Map(), network);
          const page = main(state, suffix);
          page.renderVals().onRoomServiceMode({target: {value: mode}});
          const card = page.renderVals().roomServiceRestaurants[index];
          card.open({target: {closest() {return null;}}});
          const destination = new URL(state.location.href, 'https://example.test/chain/');
          assert.equal(destination.pathname, '/chain/RoomService.html');
          assert.equal(destination.searchParams.get('restaurant'), id);
          assert.equal(destination.searchParams.get('hotel'), network ? '2' : null);
          assert.equal(destination.searchParams.get('city'), 'moscow');
          assert.equal(destination.searchParams.get('ab'), 'off');
          assert.equal(destination.searchParams.get('pop'), '1');
        });
      }
    }
  }
});

test('gallery controls do not activate restaurant cards', () => {
  const state = app('?hotel=1&ab=off');
  const page = main(state, 'Desktop');
  page.renderVals().onRoomServiceMode({target: {value: '2'}});
  const card = page.renderVals().roomServiceRestaurants?.[0];
  assert.ok(card, 'restaurant card must exist');
  card.open({detail: 1, target: {closest() {return {};}}});
  assert.equal(state.location.href, 'https://example.test/chain/MainDesktop.html?hotel=1&ab=off');
  assert.equal(page.renderVals().roomServiceStatus, '');
});

test('keyboard focus reveals a clipped restaurant without moving fully visible or pointer-focused cards', () => {
  const page = main(app('?hotel=1&ab=off'), '');
  page.renderVals().onRoomServiceMode({target: {value: '2'}});
  const restaurant = page.renderVals().roomServiceRestaurants[1];
  let destination = null, keyboard = true, left = 420, right = 700;
  const row = {scrollLeft: 100, getBoundingClientRect() {return {left: 20, right: 500};}, scrollTo(options) {destination = options.left;}};
  const card = {matches() {return keyboard;}, closest(selector) {return selector === '.room-service-dish' ? null : row;}, getBoundingClientRect() {return {left, right};}};
  assert.equal(typeof restaurant.onFocus, 'function');
  restaurant.onFocus({currentTarget: card});
  assert.equal(destination, 500);
  destination = null;
  keyboard = false;
  restaurant.onFocus({currentTarget: card});
  assert.equal(destination, null);
  keyboard = true;
  left = 30; right = 300;
  restaurant.onFocus({currentTarget: card});
  assert.equal(destination, null);
});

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
  assert.equal(main(app('?hotel=2', storage), 'Desktop').renderVals().photoOn, true);
  assert.equal(main(app('', storage), 'Desktop').renderVals().photoOn, true);
});

test('a saved cart keeps the photo collapsed on reload and across layouts for both hotel modes', () => {
  for (const network of [true, false]) {
    for (const id of ['breakfast', 'cappuccino']) {
      const storage = new Map();
      const search = network ? '?hotel=2&ab=off' : '?ab=off';
      app(search, storage, network).CAT.cart.add(id);
      for (const suffix of ['', 'Tablet', 'Desktop']) {
        const state = app(search, storage, network);
        const page = main(state, suffix);
        const view = page.renderVals();
        assert.equal(state.CAT.cart.count(), 1);
        assert.equal(view.hasPhoto, false, `${network}: ${id}: ${suffix}`);
        assert.equal(view.photoOn, false);
        assert.equal(view.compactTitleOn, network, 'only a chain hotel retains its title and back link');
        assert.equal(view.compactHeaderClass, 'chain-header--compact');
        assert.equal(view.hotelTitle, network ? 'Услуги отеля 2' : 'Услуги и сервисы');
        assert.equal(view.photoAria, 'true', 'the saved photo setting is preserved');
        if (network) assert.equal(new URL(view.networkHref, state.location.href).searchParams.has('hotel'), false);
      }
    }
  }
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
      assert.equal(page.renderVals().photoOn, false, 'a nonempty cart keeps the photo collapsed even when the photo setting is enabled');
    }
  }
});

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: adding a room-service portion collapses the photo, including dishes already in the cart`, () => {
    for (const existing of [false, true]) {
      const state = app('?hotel=2&ab=off', new Map([['uslugi-chain-room-service-mode', '1']]));
      if (existing) state.CAT.cart.add('cappuccino');
      const page = main(state, suffix);
      assert.equal(page.renderVals().photoOn, !existing, 'a saved cart collapses the initial hero');
      const add = () => page.renderVals().roomServiceDishes.find(dish => dish.id === 'cappuccino').inc();
      const expectCompact = () => {
        page.setState({flying: 0, scrolled: false});
        const view = page.renderVals();
        assert.equal(view.hasPhoto, false, `existing dish: ${existing}`);
        assert.equal(view.compactHeaderClass, 'chain-header--compact');
        assert.equal(view.compactTitleOn, true);
        assert.equal(view.photoAria, 'true', 'adding a portion does not turn off the photo setting');
      };
      add();
      assert.equal(state.CAT.cart.countOf('cappuccino'), existing ? 2 : 1);
      expectCompact();
      page.renderVals().togglePhoto();
      page.renderVals().togglePhoto();
      assert.equal(page.renderVals().photoOn, false, 'the cart keeps the hero collapsed');
      add();
      expectCompact();
    }
  });
}

for (const suffix of ['', 'Tablet', 'Desktop']) {
  test(`${suffix || 'Phone'}: single-hotel additions keep the photo collapsed after the animation and scrolling end`, () => {
    for (const source of ['card', 'modal', 'dish', 'quantity']) {
      const state = app('?ab=off', new Map([['uslugi-chain-room-service-mode', '1']]), false);
      if (source === 'quantity') state.CAT.cart.add('cappuccino');
      const page = main(state, suffix);
      assert.equal(page.renderVals().photoOn, source !== 'quantity');
      if (source === 'card') page.renderVals().items.find(card => card.id === 'breakfast').add();
      else if (source === 'modal') {
        page.openModal('breakfast');
        page.renderVals().m.add();
      } else page.renderVals().roomServiceDishes.find(dish => dish.id === 'cappuccino').inc();
      assert.equal(state.CAT.cart.count(), source === 'quantity' ? 2 : 1);
      page.setState({flying: 0, scrolled: false});
      const view = page.renderVals();
      assert.equal(view.hasPhoto, false, source);
      assert.equal(view.photoOn, false, source);
      assert.equal(view.compactTitleOn, false, source);
      assert.equal(view.photoAria, 'true', 'the photo setting stays enabled');
      assert.equal(view.hotelPage, false, 'no chain hotel navigation is introduced');
    }
  });
}

test('the photo demo setting survives switching between mobile, tablet and desktop', () => {
  for (const suffix of ['', 'Tablet', 'Desktop']) {
    for (const [search, network, compactTitle] of [
      ['?hotel=2&ab=off', true, true],
      ['?ab=off', true, false],
      ['?ab=off', false, false]
    ]) {
      const state = app(search, new Map([['uslugi-chain-photo', '0']]), network);
      const view = main(state, suffix).renderVals();
      assert.equal(view.hasPhoto, false);
      assert.equal(view.compactTitleOn, compactTitle, 'only a chain hotel retains its title and back link');
    }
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
