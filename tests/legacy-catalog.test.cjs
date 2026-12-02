const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../chain/next/catalog.js'), 'utf8');
function catalog(storage = new Map(), search = '') {
  const context = vm.createContext({
    URLSearchParams, Date, Intl,
    location: { search },
    localStorage: {
      getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    addEventListener() {}
  });
  context.window = context;
  vm.runInContext(source, context);
  return context.CAT;
}

test('off catalog contains the four Nemchinovka services with local assets', () => {
  const app = catalog();
  assert.equal(app.services.length, 4);
  assert.equal(app.byId['aqua-zone'].price, 1000);
  assert.equal(app.byId.billiards.price, 2000);
  assert.equal(app.byId['cooking-class'].price, 1000);
  assert.equal(app.byId['game-room'].price, 1000);
  assert.equal(app.byId['game-room'].img, '');
  for (const service of app.services) {
    for (const image of service.images) {
      assert.match(image, /^assets\//);
      assert.ok(fs.existsSync(path.join(__dirname, '../chain/next', image)));
    }
  }
});

test('date and duration distinguish bookings and survive a reload', () => {
  const storage = new Map();
  const app = catalog(storage);
  app.cart.add('billiards', '15:00', 1, '2026-12-03');
  app.cart.add('billiards', '15:00', 2, '2026-12-04');
  app.cart.add('billiards', '15:00', 1, '2026-12-03');
  assert.equal(app.cart.lines().length, 2);
  assert.equal(app.cart.count(), 3);
  assert.equal(app.cart.total(), 8000);
  const reloaded = catalog(storage);
  assert.equal(reloaded.cart.total(), 8000);
  assert.equal(reloaded.cart.lines()[1].date, '2026-12-04');
});

test('aqua-zone preserves adult and child tariffs as separate booking options', () => {
  const app = catalog();
  app.cart.add('aqua-zone', '10:00', 2, '2026-12-03', { adults: 1, children: 1 });
  app.cart.add('aqua-zone', '10:00', 2, '2026-12-03', { adults: 2, children: 0 });
  assert.equal(app.cart.lines().length, 2);
  assert.equal(app.cart.total(), 7000);
  const order = app.cart.placeOrder();
  assert.equal(order.lines[0].options.children, 1);
});

test('legacy cart does not touch the approved catalog cart', () => {
  const approved = '[{"id":"bike","key":"bike|10:00|1","time":"10:00","qty":1,"count":1}]';
  const storage = new Map([['uslugi-chain-proto-cart-v1', approved]]);
  const app = catalog(storage);
  assert.equal(app.cart.count(), 0);
  app.cart.add('aqua-zone', '11:00', 2, '2026-12-03');
  assert.equal(storage.get('uslugi-chain-proto-cart-v1'), approved);
  const order = app.cart.placeOrder();
  assert.equal(order.total, 2000);
  assert.equal(order.lines[0].date, '2026-12-03');
  assert.equal(app.cart.count(), 0);
  assert.equal(catalog(storage).cart.lastOrder().total, 2000);
});

test('invalid saved bookings and nonpositive quantities cannot corrupt totals', () => {
  const app = catalog();
  app.cart.add('missing', '', 1);
  app.cart.add('billiards', '15:00', -2, '2026-12-03');
  assert.equal(app.cart.total(), 2000);
  const key = app.cart.lines()[0].key;
  app.cart.setCount(key, -1);
  assert.equal(app.cart.count(), 0);
  assert.equal(app.cart.total(), 0);
});
