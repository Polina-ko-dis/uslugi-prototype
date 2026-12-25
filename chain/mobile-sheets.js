/* Mobile sheet handles share the editor's existing close action. */
(function () {
  'use strict';
  var drag = null, settling = null, settleTimer;
  function mobile() { return window.matchMedia('(max-width: 699px)').matches; }
  function closest(target, selector) { return target && target.closest ? target.closest(selector) : null; }
  function reset(sheet) {
    sheet.style.removeProperty('--sheet-offset');
    sheet.classList.remove('mobile-sheet--dragging');
    sheet.classList.remove('mobile-sheet--settling');
  }
  function release(previous) {
    if (previous.handle.hasPointerCapture(previous.id)) previous.handle.releasePointerCapture(previous.id);
  }
  function settle(previous, dismiss) {
    settling = previous.sheet;
    settling.classList.remove('mobile-sheet--dragging');
    settling.classList.add('mobile-sheet--settling');
    settling.style.setProperty('--sheet-offset', dismiss ? (settling.getBoundingClientRect().height + 48) + 'px' : '0px');
    settleTimer = setTimeout(function () {
      var sheet = settling;
      settling = null;
      // Run the same action as the original close control, after the exit animation.
      if (dismiss && sheet.isConnected && mobile()) previous.handle.click();
      reset(sheet);
    }, 220);
  }
  function cancel() {
    if (drag) { var previous = drag; drag = null; release(previous); reset(previous.sheet); }
    if (settling) { clearTimeout(settleTimer); reset(settling); settling = null; }
  }
  document.addEventListener('dragstart', function (event) {
    // As the sheet moves, the drag's original point can expose the backdrop link.
    // Block browser drag-and-drop throughout our gesture, regardless of its target.
    if (drag || mobile() && closest(event.target, '[data-sheet-handle]')) event.preventDefault();
  }, true);
  document.addEventListener('pointerdown', function (event) {
    if (!mobile() || drag || settling || event.isPrimary === false || event.button !== 0) return;
    var handle = closest(event.target, '[data-sheet-handle]');
    var sheet = closest(handle, '[data-mobile-sheet]');
    if (!sheet) return;
    drag = { handle: handle, sheet: sheet, id: event.pointerId, x: event.clientX, y: event.clientY,
      lastY: event.clientY, lastTime: event.timeStamp, velocity: 0, offset: 0, moved: false };
    handle.setPointerCapture(event.pointerId);
  }, true);
  document.addEventListener('pointermove', function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (dy <= 0 || Math.abs(dx) >= dy) { cancel(); return; }
      drag.moved = true;
      drag.sheet.classList.add('mobile-sheet--dragging');
    }
    event.preventDefault();
    var elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY; drag.lastTime = event.timeStamp;
    drag.offset = Math.max(0, dy);
    drag.sheet.style.setProperty('--sheet-offset', drag.offset + 'px');
  }, { capture: true, passive: false });
  document.addEventListener('pointerup', function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    var previous = drag; drag = null;
    release(previous);
    if (!previous.moved) return;
    var threshold = Math.max(72, Math.min(140, previous.sheet.getBoundingClientRect().height * .2));
    var flick = previous.offset >= 24 && previous.velocity > .5 && event.timeStamp - previous.lastTime < 100;
    settle(previous, previous.offset >= threshold || flick);
  }, true);
  function interrupted(event) {
    if (!drag || event.pointerId !== drag.id) return;
    var previous = drag; drag = null;
    release(previous);
    settle(previous, false);
  }
  document.addEventListener('pointercancel', interrupted, true);
  document.addEventListener('lostpointercapture', interrupted, true);
  document.addEventListener('click', function (event) {
    if (!mobile()) return;
    var handle = closest(event.target, '[data-sheet-handle]');
    // Keep keyboard and assistive-technology activation; a tap is not a swipe.
    var block = handle && event.detail > 0;
    var overlay = closest(event.target, '.ov');
    var sheet = overlay && overlay.parentElement.querySelector('[data-mobile-sheet]');
    if (sheet && sheet.querySelector('[data-sheet-handle]')) block = true;
    if (event.target.matches && event.target.matches('dialog[data-mobile-sheet]')) {
      var rect = event.target.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) block = true;
    }
    if (block) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', cancel);
})();
