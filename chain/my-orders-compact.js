/* Persistent, receipt-scoped compaction after delivery. */
(function () {
  'use strict';
  var hour = 3600000, memory = Object.create(null);
  function saved(key) {
    try { if (localStorage.getItem(key) === '1') return true; } catch (_) {}
    return !!memory[key];
  }
  function remember(key) {
    memory[key] = true;
    try { localStorage.setItem(key, '1'); } catch (_) {}
  }
  function stop(comp) {
    if (comp.__ordersCompactTimer != null) clearTimeout(comp.__ordersCompactTimer);
    comp.__ordersCompactTimer = null;
  }
  function values(comp, view) {
    if (!view.trackingOn || !Number.isFinite(view.trackingDeliveredAt) || !comp.__trackingIdentity) {
      stop(comp); comp.__ordersCompactReceipt = null; return false;
    }
    var key = 'uslugi-chain-order-compact-v1:' + comp.__trackingIdentity;
    var delivery = view.trackingDeliveredAt, deadline = delivery + hour, now = Date.now();
    if (!comp.__ordersCompactReceipt || comp.__ordersCompactReceipt.key !== key) stop(comp);
    comp.__ordersCompactReceipt = {key: key, deliveredAt: delivery};
    var compact = now >= delivery && (saved(key) || now >= deadline);
    if (compact) { remember(key); stop(comp); }
    else if (now >= delivery && comp.__ordersCompactTimer == null) {
      comp.__ordersCompactTimer = setTimeout(function () {
        comp.__ordersCompactTimer = null;
        comp.setState({ordersCompactTick: Date.now()});
      }, deadline - now);
    }
    return compact;
  }
  function mount(page) {
    if (page.__ordersCompactLifecycle) return;
    function refresh() { page.setState({ordersCompactTick: Date.now()}); }
    function leave() {
      // Adaptive redirects change only the document layout, not the user's screen.
      if (window.ChainVersion && window.ChainVersion.redirecting) return;
      [page].concat(Object.keys(page.__ordersChildren || {}).map(function (key) {return page.__ordersChildren[key];}))
        .forEach(function (comp) {
          var receipt = comp.__ordersCompactReceipt;
          if (receipt && Date.now() >= receipt.deliveredAt) remember(receipt.key);
        });
    }
    function restore(event) { if (event.persisted) refresh(); }
    var listeners = [['pagehide', leave], ['pageshow', restore], ['focus', refresh]];
    listeners.forEach(function (entry) {window.addEventListener(entry[0], entry[1]);});
    page.__ordersCompactLifecycle = listeners;
  }
  function destroy(page) {
    stop(page);
    (page.__ordersCompactLifecycle || []).forEach(function (entry) {window.removeEventListener(entry[0], entry[1]);});
    page.__ordersCompactLifecycle = null;
  }
  window.OrderCompact = {values: values, mount: mount, stop: stop, destroy: destroy};
})();
