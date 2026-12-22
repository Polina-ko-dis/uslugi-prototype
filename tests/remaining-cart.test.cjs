const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '../chain');

function app(search = '?hotel=1&city=moscow') {
  const storage = new Map(), listeners = new Map();
  const context = vm.createContext({URL, URLSearchParams,
    location: {search, href: 'http://example.test/chain/SuccessTablet.html' + search},
    document: {body: {getAttribute() {return null;}}, activeElement: null,
      addEventListener(type, fn) {listeners.set(type, fn);},
      removeEventListener(type, fn) {if (listeners.get(type) === fn) listeners.delete(type);}},
    localStorage: {getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value)},
    addEventListener() {},
    DCLogic: class {constructor(props) {this.props = props; this.state = {};} setState(patch) {Object.assign(this.state, patch);}}
  });
  context.window = context;
  for (const file of ['catalog.js', 'proto-logic.js', 'remaining-cart.js']) {
    if (fs.existsSync(path.join(root, file))) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  context.P.chainHref = href => href + search;
  function component(suffix = '', props = {}) {
    const html = fs.readFileSync(path.join(root, 'Success' + suffix + '.html'), 'utf8');
    const script = html.match(/<script type="text\/x-dc-logic"[^>]*>([\s\S]*?)<\/script>/)[1];
    const Component = vm.runInContext('(function () {' + script + ';return Component;})()', context);
    return new Component({payment: 'hotel', status: 'confirmed', ...props});
  }
  function mixedOrder(group) {
    context.CAT.cart.add('caprese'); context.CAT.cart.add('caprese');
    context.CAT.cart.add('bike', '15:00', 3);
    return context.CAT.cart.placeOrder(group);
  }
  return {context, component, mixedOrder, listeners};
}

for (const suffix of ['', 'Tablet', 'Desktop']) {
  for (const first of ['room-service', 'services']) {
    test(`${suffix || 'Phone'}: ${first} checkout reminds only about unsubmitted positions`, () => {
      const a = app(); a.mixedOrder(first); const comp = a.component(suffix);
      const view = comp.renderVals();
      assert.equal(view.remainingCartOn, true);
      assert.equal(view.remainingReminderOn, true, 'remaining items are immediately available');
      assert.deepEqual(Array.from(view.remainingItems, item => item.id), first === 'room-service' ? ['bike'] : ['caprese']);
      assert.equal(view.remainingCount, first === 'room-service' ? 1 : 2);
      assert.equal(view.remainingTotal, first === 'room-service' ? '1 500 ₽' : '1 180 ₽');
      assert.equal(view.remainingShowTotal, true);
      const url = new URL(view.remainingHref, a.context.location.href);
      assert.equal(url.pathname, '/chain/Cart' + suffix + '.html');
      assert.equal(url.searchParams.get('cartGroup'), first === 'room-service' ? 'services' : 'room-service');
      assert.equal(url.searchParams.get('hotel'), '1');
      assert.equal(url.searchParams.get('city'), 'moscow');
      assert.equal(a.context.CAT.cart.lastOrder().group, first);
      assert.equal(view.orderLines.length, 1, 'submitted order summary stays independent');
    });
  }
}

test('no reminder for demo confirmation, an empty cart or incomplete payment', () => {
  const a = app(); a.context.CAT.cart.add('caprese');
  assert.equal(a.component().renderVals().remainingCartOn, false);
  a.context.CAT.cart.placeOrder('room-service');
  assert.equal(a.component().renderVals().remainingCartOn, false);
  a.context.CAT.cart.add('bike');
  for (const props of [{status: 'loading'}, {status: 'checking'}, {status: 'failed'}, {payment: 'pending'}]) {
    assert.equal(a.component('', props).renderVals().remainingCartOn, false);
  }
});

test('closing the reminder preserves the cart, and the compact control reopens it', () => {
  const a = app(); a.mixedOrder('services'); const comp = a.component('Tablet');
  comp.renderVals().closeRemainingReminder();
  assert.equal(comp.renderVals().remainingReminderOn, false);
  assert.equal(comp.renderVals().remainingCartOn, true);
  assert.equal(a.context.CAT.cart.count(), 2);
  comp.renderVals().toggleRemainingReminder();
  assert.equal(comp.renderVals().remainingReminderOn, true);
  comp.setState({trackingTick: 1});
  assert.equal(comp.renderVals().remainingReminderOn, true);
});

test('Escape closes the nonmodal reminder and restores focus to its toggle', () => {
  const a = app(); a.mixedOrder('room-service'); const comp = a.component('Tablet');
  let focused = 0, prevented = 0;
  comp.renderVals().setRemainingToggle({focus() {focused++;}});
  comp.renderVals().onRemainingKey({key: 'Escape', preventDefault() {prevented++;}, stopPropagation() {}});
  assert.equal(comp.renderVals().remainingReminderOn, false);
  assert.equal(focused, 1); assert.equal(prevented, 1);
});

test('live cart changes update quantities, and removing the final position hides the entry', () => {
  const a = app(); a.mixedOrder('room-service'); const comp = a.component();
  a.context.CAT.cart.add('bike', '15:00', 3);
  assert.equal(comp.renderVals().remainingCount, 2);
  assert.equal(comp.renderVals().remainingItems[0].sum, '3 000 ₽');
  a.context.CAT.cart.setCount(a.context.CAT.cart.lines()[0].key, 0);
  assert.equal(comp.renderVals().remainingCartOn, false);
  assert.equal(comp.renderVals().remainingReminderOn, false);
});

test('several remaining groups have no misleading shared checkout total', () => {
  const a = app(); a.mixedOrder('services');
  a.context.CAT.cart.add('tokyo:caprese');
  const view = a.component('Desktop').renderVals();
  assert.equal(view.remainingShowTotal, false);
  assert.equal(view.remainingItems.length, 2);
  assert.match(view.remainingItems[1].meta, /Токио/);
});

test('free and quoted services keep their actual price labels', () => {
  const a = app(); a.mixedOrder('services');
  a.context.CAT.cart.add('pet-bed'); a.context.CAT.cart.add('banya-wood');
  const view = a.component().renderVals();
  assert.equal(view.remainingItems.find(item => item.id === 'pet-bed').sum, 'Бесплатно');
  assert.equal(view.remainingItems.find(item => item.id === 'banya-wood').sum, 'По запросу');
});

test('outside clicks close the reminder and unmount removes its listener', () => {
  const a = app(); a.mixedOrder('services'); const comp = a.component('Tablet');
  comp.renderVals().setRemainingRoot({contains() {return false;}});
  a.listeners.get('pointerdown')({target: {}});
  assert.equal(comp.renderVals().remainingReminderOn, false);
  comp.componentWillUnmount();
  assert.equal(a.listeners.has('pointerdown'), false);
  assert.equal(a.listeners.has('keydown'), false);
});

test('Escape dismisses the autoopened reminder without moving focus from the page', () => {
  const a = app(); a.mixedOrder('services'); const comp = a.component('Tablet');
  let focused = 0, prevented = 0;
  comp.renderVals().setRemainingToggle({focus() {focused++;}});
  comp.renderVals().setRemainingRoot({contains() {return false;}});
  const keydown = a.listeners.get('keydown');
  assert.equal(typeof keydown, 'function');
  keydown({key: 'Escape', preventDefault() {prevented++;}});
  assert.equal(comp.renderVals().remainingReminderOn, false);
  assert.equal(focused, 0); assert.equal(prevented, 1);
  assert.equal(a.context.CAT.cart.count(), 2);
});

test('phone item cards stay visible while using the order page', () => {
  const a = app(); a.mixedOrder('services'); const comp = a.component();
  assert.equal(comp.renderVals().remainingReminderOn, true);
  comp.renderVals().setRemainingRoot({contains() {return false;}});
  a.listeners.get('pointerdown')({target: {}});
  assert.equal(comp.renderVals().remainingReminderOn, true);
  assert.equal(a.context.CAT.cart.count(), 2);
  assert.deepEqual(Array.from(comp.renderVals().remainingItems, item => item.id), ['caprese']);
});
