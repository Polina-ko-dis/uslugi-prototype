const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const file = path.join(__dirname, '../chain/mobile-sheets.js');

function fixture(width = 390) {
  const listeners = new Map(), timers = new Map(), properties = new Map(), classes = new Set();
  let closed = 0, timerId = 0;
  const sheet = {
    isConnected: true, offsetHeight: 700,
    style: { setProperty(key, value) { properties.set(key, value); }, removeProperty(key) { properties.delete(key); } },
    classList: { add(name) { classes.add(name); }, remove(name) { classes.delete(name); } },
    matches(selector) { return selector === '[data-mobile-sheet]'; },
    querySelector(selector) { return selector === '[data-sheet-handle]' ? handle : null; },
    getBoundingClientRect() { return { left: 0, right: width, top: 100, bottom: 800, height: 700 }; }
  };
  const handle = {
    closest(selector) { return selector === '[data-sheet-handle]' ? this : selector === '[data-mobile-sheet]' ? sheet : null; },
    setPointerCapture(id) { this.capture = id; }, hasPointerCapture(id) { return this.capture === id; },
    releasePointerCapture() { this.capture = null; }, click() { closed++; }
  };
  const backdrop = { closest(selector) { return selector === '.ov' ? this : null; }, parentElement: { querySelector() { return sheet; } } };
  const document = { addEventListener(type, fn) { listeners.set(type, fn); } };
  const window = {
    innerWidth: width, matchMedia() { return { matches: width < 700 }; },
    addEventListener(type, fn) { listeners.set('window:' + type, fn); }
  };
  vm.runInNewContext(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '', {
    window, document,
    setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id) { timers.delete(id); }
  });
  function emit(type, extra = {}) {
    const event = { target: handle, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0,
      clientX: 195, clientY: 110, timeStamp: 0, detail: 1,
      preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() { this.stopped = true; }, ...extra };
    listeners.get(type)?.(event);
    return event;
  }
  return { emit, sheet, handle, backdrop, properties, classes, closed: () => closed,
    flush() { for (const [id, fn] of [...timers]) { timers.delete(id); fn(); } } };
}

test('dragging the handle moves the sheet and a long downward pull closes it once', () => {
  const f = fixture();
  f.emit('pointerdown');
  f.emit('pointermove', { clientY: 270, timeStamp: 300 });
  assert.equal(f.properties.get('--sheet-offset'), '160px');
  f.emit('pointerup', { clientY: 270, timeStamp: 320 });
  f.flush();
  assert.equal(f.closed(), 1);
});

test('moving the sheet cannot hand its pointer gesture to the backdrop link', () => {
  const f = fixture();
  f.emit('pointerdown', { pointerType: 'mouse' });
  f.emit('pointermove', { pointerType: 'mouse', clientY: 135, timeStamp: 30 });
  const nativeDrag = f.emit('dragstart', { target: f.backdrop });
  assert.equal(nativeDrag.defaultPrevented, true);
  f.emit('pointermove', { pointerType: 'mouse', clientY: 280, timeStamp: 300 });
  f.emit('pointerup', { pointerType: 'mouse', clientY: 280, timeStamp: 320 });
  f.flush();
  assert.equal(f.closed(), 1);
});

test('native dragging outside a sheet handle and on desktop keeps its default behavior', () => {
  assert.equal(fixture().emit('dragstart', { target: { closest() { return null; } } }).defaultPrevented, undefined);
  assert.equal(fixture(1200).emit('dragstart').defaultPrevented, undefined);
});

test('a short slow pull returns the sheet without closing', () => {
  const f = fixture();
  f.emit('pointerdown');
  f.emit('pointermove', { clientY: 140, timeStamp: 300 });
  f.emit('pointerup', { clientY: 140, timeStamp: 320 });
  f.flush();
  assert.equal(f.closed(), 0);
  assert.equal(f.properties.has('--sheet-offset'), false);
});

test('a short quick downward flick closes, but a held pull does not', () => {
  for (const [releasedAt, expected] of [[60, 1], [400, 0]]) {
    const f = fixture();
    f.emit('pointerdown');
    f.emit('pointermove', { clientY: 150, timeStamp: 50 });
    f.emit('pointerup', { clientY: 150, timeStamp: releasedAt });
    f.flush();
    assert.equal(f.closed(), expected);
  }
});

test('pointer cancellation, horizontal swipes and other fingers never dismiss a sheet', () => {
  for (const end of ['pointercancel', 'lostpointercapture']) {
    const f = fixture();
    f.emit('pointerdown');
    f.emit('pointermove', { clientY: 270, timeStamp: 300 });
    f.emit(end, { clientY: 270, timeStamp: 320 });
    f.flush();
    assert.equal(f.closed(), 0);
    assert.equal(f.properties.has('--sheet-offset'), false);
  }
  const f = fixture();
  f.emit('pointerdown');
  f.emit('pointermove', { clientX: 360, clientY: 150, timeStamp: 100 });
  f.emit('pointerup', { clientX: 360, clientY: 150, timeStamp: 120 });
  f.emit('pointermove', { pointerId: 2, clientY: 400 });
  f.flush();
  assert.equal(f.closed(), 0);
});

test('phone backdrop clicks and handle taps are ignored, keyboard activation is available', () => {
  const f = fixture();
  assert.equal(f.emit('click', { target: f.backdrop }).defaultPrevented, true);
  assert.equal(f.emit('click').defaultPrevented, true);
  assert.equal(f.emit('click', { detail: 0 }).defaultPrevented, undefined);
});

test('desktop keeps its existing controls and does not drag', () => {
  const f = fixture(1200);
  f.emit('pointerdown');
  f.emit('pointermove', { clientY: 400, timeStamp: 100 });
  f.emit('pointerup', { clientY: 400, timeStamp: 120 });
  assert.equal(f.emit('click', { target: f.backdrop }).defaultPrevented, undefined);
  f.flush();
  assert.equal(f.closed(), 0);
  assert.equal(f.properties.size, 0);
});
