/* Each restaurant keeps its own requested delivery time. */
(function () {
  'use strict';
  var P = window.P;
  var cartPageVals = P.cartPageVals;
  var maps = Object.create(null);
  var hour = 3600000;
  function key() { return 'uslugi-chain-delivery-time-v1' + (P.chainHotel ? '-hotel-' + P.chainHotel : ''); }
  function times() {
    var name = key();
    if (!maps[name]) {
      try {
        var stored = JSON.parse(localStorage.getItem(name));
        maps[name] = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
      } catch (ignore) { maps[name] = {}; }
    }
    return maps[name];
  }
  function persist() { try { localStorage.setItem(key(), JSON.stringify(times())); } catch (ignore) {} }
  function valid(value, now) {
    var stamp = typeof value === 'string' ? Date.parse(value) : NaN;
    return isFinite(stamp) && stamp > now && stamp <= now + 24 * hour ? new Date(stamp).toISOString() : null;
  }
  P.cartDeliveryTime = function (groupId) { return valid(times()[groupId], Date.now()); };
  P.clearCartDeliveryTime = function (groupId) { delete times()[groupId]; persist(); };
  P.clearDeliveryClock = function (comp) {
    if (comp.__deliveryClockTimer != null) clearTimeout(comp.__deliveryClockTimer);
    comp.__deliveryClockTimer = null;
    comp.__deliveryTimeRow = null;
  };
  P.deliveryTimeOptions = function (now, selected) {
    var stamp = now.getTime();
    var start = new Date(stamp);
    start.setSeconds(0, 0);
    var choice = valid(selected, stamp);
    if (choice) {
      start.setMinutes(new Date(choice).getMinutes());
      if (start.getTime() > stamp) start = new Date(start.getTime() - hour);
    }
    var values = [];
    for (var i = 1; i <= 24; i++) values.push(new Date(start.getTime() + i * hour).toISOString());
    return [{value: 'ready', label: 'По готовности'}].concat(values.map(function (value) {
      return {value: value, label: P.deliveryTimeLabel(value, now)};
    }));
  };
  P.cartPageVals = function (comp, suffix, options) {
    var values = cartPageVals(comp, suffix, options);
    var group = values.activeGroups[0];
    var selected = group && group.roomService ? P.cartDeliveryTime(group.id) : null;
    var choices = P.deliveryTimeOptions(new Date(), selected);
    function refresh() { comp.setState({deliveryTimeVersion: (comp.state.deliveryTimeVersion || 0) + 1}); }
    function choose(value, focus) {
      if (!group || !group.roomService) return;
      if (!choices.some(function (option) { return option.value === value; }) || value !== 'ready' && !valid(value, Date.now())) { refresh(); return; }
      if (value === 'ready') delete times()[group.id];
      else times()[group.id] = value;
      if (focus) comp.__deliveryTimeFocus = value;
      comp.__deliveryTimeReveal = true;
      persist();
      refresh();
    }
    if (!values.isRoomService || !values.showCart) P.clearDeliveryClock(comp);
    return Object.assign(values, {
      showDeliveryTime: !!group && !!group.roomService,
      deliveryTimeValue: selected || 'ready', deliveryTimeOptions: choices,
      deliveryTimeChips: choices.map(function (slot, index) {
        var checked = slot.value === (selected || 'ready');
        return {
          value: slot.value, label: slot.label, checked: checked ? 'true' : 'false', tabIndex: checked ? 0 : -1,
          className: 'cart-delivery-time__chip' + (checked ? ' cart-delivery-time__chip--active' : ''),
          pick: function () { choose(slot.value, true); },
          setEl: function (el) {
            if (el && comp.__deliveryTimeFocus === slot.value) { comp.__deliveryTimeFocus = null; el.focus(); }
          },
          onKey: function (event) {
            var next;
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % choices.length;
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + choices.length - 1) % choices.length;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = choices.length - 1;
            else return;
            event.preventDefault();
            choose(choices[next].value, true);
          }
        };
      }),
      setDeliveryTimeRow: function (el) {
        if (!el) return;
        if (comp.__deliveryTimeRow !== el || comp.__deliveryTimeRowGroup !== group.id || comp.__deliveryTimeReveal) {
          var chip = el.querySelector('[aria-checked="true"]');
          if (chip) {
            var bounds = el.getBoundingClientRect(), rect = chip.getBoundingClientRect();
            var inset = parseFloat(getComputedStyle(el).paddingLeft) || 0;
            if (rect.left < bounds.left + inset) el.scrollLeft += rect.left - bounds.left - inset;
            else if (rect.right > bounds.right - inset) el.scrollLeft += rect.right - bounds.right + inset;
          }
          comp.__deliveryTimeReveal = false;
          comp.__deliveryTimeRow = el;
          comp.__deliveryTimeRowGroup = group.id;
        }
        if (comp.__deliveryClockTimer != null || !el.getClientRects().length) return;
        comp.__deliveryClockTimer = setTimeout(function () {
          comp.__deliveryClockTimer = null;
          if (el.isConnected) refresh();
        }, 60000 - Date.now() % 60000 + 20);
      },
      onDeliveryTime: function (event) {
        choose(event.target.value, false);
      }
    });
  };
})();
