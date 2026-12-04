const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = path.join(__dirname, '../chain/radio/chain-version.js');
const root = 'https://example.test/uslugi-prototype/chain/radio/';

function open(name, { width = 900, redesign = '1', network = '1' } = {}) {
  const assignments = [], redirects = [];
  const storage = new Map([['uslugi-chain-redesign', redesign], ['uslugi-chain-network', network]]);
  const context = {
    URL, innerWidth: width,
    location: {
      href: root + name,
      assign: url => assignments.push(url),
      replace: url => redirects.push(url),
      reload: () => assignments.push('reload')
    },
    document: { currentScript: { src: root + 'chain-version.js?v=1' } },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    }
  };
  context.window = context;
  vm.runInNewContext(fs.existsSync(script) ? fs.readFileSync(script, 'utf8') : '', context);
  return { context, assignments, redirects, storage };
}

test('the radio comparison opens without redirecting even when redesign was enabled elsewhere', () => {
  const p = open('MainTablet.html?hotel=2&ab=off&pop=1');
  assert.equal(p.context.ChainVersion?.enabled, false);
  assert.equal(p.context.ChainVersion.networkEnabled, true);
  assert.deepEqual(p.redirects, []);
  assert.deepEqual(p.assignments, []);
  assert.equal(p.storage.get('uslugi-chain-redesign'), '1');
});

test('changing network mode keeps the radio route and removes only hotel context', () => {
  const p = open('MainTablet.html?hotel=2&ab=off&pop=1#services');
  assert.equal(typeof p.context.ChainVersion?.toggleNetwork, 'function');
  p.context.ChainVersion.toggleNetwork();
  assert.equal(p.storage.get('uslugi-chain-network'), '0');
  assert.equal(p.context.ChainVersion.networkEnabled, false);
  assert.deepEqual(p.assignments, [root + 'MainTablet.html?ab=off&pop=1#services']);

  const single = open('Main.html?ab=off', { network: '0' });
  single.context.ChainVersion.toggleNetwork();
  assert.equal(single.storage.get('uslugi-chain-network'), '1');
  assert.deepEqual(single.assignments, ['reload']);
});

test('the redesign switch goes to the existing responsive redesign and preserves page parameters', () => {
  for (const [width, page] of [[390, 'Service'], [900, 'ServiceTablet'], [1440, 'ServiceDesktop']]) {
    const p = open('ServiceTablet.html?hotel=3&s=billiards&ab=off#details', { width });
    assert.equal(typeof p.context.ChainVersion?.toggle, 'function');
    p.context.ChainVersion.toggle();
    assert.deepEqual(p.assignments, [
      'https://example.test/uslugi-prototype/chain/' + page + '.html?hotel=3&s=billiards&ab=off#details'
    ]);
    assert.equal(p.storage.get('uslugi-chain-redesign'), '1');
  }
});
