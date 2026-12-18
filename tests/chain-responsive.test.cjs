const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../chain/chain-version.js'), 'utf8');
const root = 'https://example.test/uslugi-prototype/chain/';

function page(name, width, saved = '1', network = '1') {
  const listeners = new Map(), redirects = [], assignments = [];
  const storage = new Map([['uslugi-chain-redesign', saved], ['uslugi-chain-network', network]]);
  const context = {
    URL, URLSearchParams, innerWidth: width,
    location: {
      href: root + name,
      replace: url => redirects.push(url),
      assign: url => assignments.push(url),
      reload: () => assignments.push('reload')
    },
    document: {
      currentScript: {src: root + 'chain-version.js?v=1'},
      documentElement: {style: {}}
    },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    addEventListener: (event, callback) => listeners.set(event, callback)
  };
  context.window = context;
  vm.runInNewContext(source, context);
  return {
    context, redirects, assignments, storage,
    resize(width) { context.innerWidth = width; listeners.get('resize')?.(); }
  };
}

test('opening a desktop redesign on a phone loads the mobile page and keeps its parameters', () => {
  const p = page('MainDesktop.html?ab=off&pop=3&c=spa#popular', 390);
  assert.deepEqual(p.redirects, [root + 'Main.html?ab=off&pop=3&c=spa#popular']);
});

test('redesign follows width thresholds in both directions for every page type', () => {
  for (const type of ['Main', 'Service', 'Cart', 'Success']) {
    for (const [width, suffix] of [[320, ''], [699, ''], [700, 'Tablet'], [1179, 'Tablet'], [1180, 'Desktop'], [1440, 'Desktop']]) {
      const current = suffix === 'Desktop' ? '' : 'Desktop';
      const p = page(type + current + '.html?s=breakfast&from=main', width);
      assert.deepEqual(p.redirects, [root + type + suffix + '.html?s=breakfast&from=main']);
    }
  }
});

test('responsive hotel navigation retains an open service or a closed service card position', () => {
  for (const key of ['service', 'focus']) {
    const p = page('MainDesktop.html?hotel=3&' + key + '=sup&ab=off&pop=1', 390);
    assert.deepEqual(p.redirects, [root + 'Main.html?hotel=3&' + key + '=sup&ab=off&pop=1']);
  }
});

test('resizing within one layout does not reload, while crossing a threshold selects the next layout', () => {
  const desktop = page('MainDesktop.html?ab=off&pop=1', 1440);
  desktop.resize(1200);
  assert.deepEqual(desktop.redirects, []);
  desktop.resize(900);
  assert.deepEqual(desktop.redirects, [root + 'MainTablet.html?ab=off&pop=1']);

  const tablet = page('CartTablet.html?from=main', 900);
  tablet.resize(390);
  assert.deepEqual(tablet.redirects, [root + 'Cart.html?from=main']);

  const mobile = page('Service.html?s=breakfast', 390);
  mobile.resize(1440);
  assert.deepEqual(mobile.redirects, [root + 'ServiceDesktop.html?s=breakfast']);
});

test('turning redesign on from the responsive baseline selects a page for the current width', () => {
  const p = page('next/MainDesktop.html?ab=off&pop=1', 390, '0');
  p.context.ChainVersion.toggle();
  assert.equal(p.storage.get('uslugi-chain-redesign'), '1');
  assert.deepEqual(p.assignments, [root + 'Main.html?ab=off&pop=1']);
});

test('the baseline remains responsive without page reloads and switching off keeps its page context', () => {
  const baseline = page('next/MainDesktop.html?ab=off&pop=1', 390, '0');
  baseline.resize(1440);
  assert.deepEqual(baseline.redirects, []);
  const redesign = page('ServiceTablet.html?s=breakfast&from=main', 900);
  redesign.context.ChainVersion.toggle();
  assert.deepEqual(redesign.assignments, [root + 'next/ServiceTablet.html?s=breakfast&from=main']);
});

test('network mode is shared between redesign versions and resets hotel context when disabled', () => {
  assert.equal(page('MainDesktop.html', 1440, '1', null).context.ChainVersion.networkEnabled, false);
  const redesign = page('MainDesktop.html?hotel=2&ab=off&pop=1', 1440);
  assert.equal(redesign.context.ChainVersion.networkEnabled, true);
  redesign.context.ChainVersion.toggleNetwork();
  assert.equal(redesign.storage.get('uslugi-chain-network'), '0');
  assert.deepEqual(redesign.assignments, [root + 'MainDesktop.html?ab=off&pop=1']);
  const baseline = page('next/MainDesktop.html?ab=off&pop=1', 1440, '0', redesign.storage.get('uslugi-chain-network'));
  assert.equal(baseline.context.ChainVersion.networkEnabled, false);
  baseline.context.ChainVersion.toggle();
  assert.equal(baseline.storage.get('uslugi-chain-network'), '0');
  baseline.context.ChainVersion.toggleNetwork();
  assert.equal(baseline.storage.get('uslugi-chain-network'), '1');
});

test('single-hotel mode strips hotel deep links without affecting redesign choice', () => {
  const p = page('MainDesktop.html?hotel=4&ab=off', 1440, '1', '0');
  assert.deepEqual(p.redirects, [root + 'MainDesktop.html?ab=off']);
  assert.equal(p.context.ChainVersion.enabled, true);
});
