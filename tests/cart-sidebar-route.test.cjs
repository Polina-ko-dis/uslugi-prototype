const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function destination(width, route, network = true, redirecting = false, resizedWidth) {
  let result;
  const listeners = {};
  const file = path.join(__dirname, '..', 'chain', 'cart-sidebar-route.js');
  const state = {URL, innerWidth: width, ChainVersion: {networkEnabled: network, redirecting},
    addEventListener(type, handler) {listeners[type] = handler;},
    location: {href: 'https://example.test/chain/' + route, replace(url) {result = url;}}};
  state.window = state;
  if (fs.existsSync(file)) vm.runInNewContext(fs.readFileSync(file, 'utf8'), state);
  if (resizedWidth !== undefined) {
    state.innerWidth = resizedWidth;
    if (listeners.resize) listeners.resize();
  }
  return result;
}

test('wide cart links open the persistent storefront cart at the same gutter breakpoint', () => {
  assert.equal(destination(1023, 'CartTablet.html?hotel=2'), undefined);
  assert.equal(destination(1024, 'CartTablet.html?hotel=2&cartGroup=services'),
    'https://example.test/chain/MainTablet.html?hotel=2&cartGroup=services');
  assert.equal(destination(1440, 'CartDesktop.html?hotel=1&city=moscow'),
    'https://example.test/chain/MainDesktop.html?hotel=1&city=moscow');
  assert.equal(destination(1440, 'CartDesktop.html', false), 'https://example.test/chain/MainDesktop.html');
});

test('wide cart routing respects chain context and an in-progress layout redirect', () => {
  assert.equal(destination(1440, 'CartDesktop.html'), undefined);
  assert.equal(destination(1440, 'CartDesktop.html?hotel=5'), undefined);
  assert.equal(destination(1440, 'CartTablet.html?hotel=1', true, true), undefined);
});

test('an open tablet cart becomes persistent when resized across 1024px', () => {
  assert.equal(destination(1023, 'CartTablet.html?hotel=2&cartGroup=services', true, false, 1024),
    'https://example.test/chain/MainTablet.html?hotel=2&cartGroup=services');
  assert.equal(destination(1000, 'CartTablet.html?hotel=2', true, false, 1023), undefined);
  assert.equal(destination(1023, 'CartTablet.html?hotel=2', true, true, 1024), undefined);
});
