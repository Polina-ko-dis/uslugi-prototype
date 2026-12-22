/* The confirmation keeps the still-unsubmitted order within reach. */
(function () {
  'use strict';
  function destroy(comp) {
    if (comp.__remainingOutside) document.removeEventListener('pointerdown', comp.__remainingOutside, true);
    if (comp.__remainingKey) document.removeEventListener('keydown', comp.__remainingKey);
    comp.__remainingOutside = null;
    comp.__remainingKey = null;
    comp.__remainingRoot = null;
    comp.__remainingToggle = null;
  }
  function values(comp, view, suffix) {
    var inline = !suffix;
    var C = window.CAT, order = C.cart.lastOrder();
    var lines = C.cart.lines().filter(function (line) { return C.byId[line.id]; });
    if (!view.isDone || !order || !lines.length) {
      destroy(comp);
      return Object.assign({}, view, {remainingCartOn: false, remainingReminderOn: false});
    }
    var identity = order.no + ':' + (order.createdAt || JSON.stringify(order.lines));
    if (comp.__remainingOrder !== identity) {
      comp.__remainingOrder = identity;
      comp.__remainingOpen = !inline;
    }
    var groups = [];
    lines.forEach(function (line) {
      var group = C.orderGroupOf(line.id);
      if (groups.indexOf(group) < 0) groups.push(group);
    });
    var restaurants = [];
    lines.forEach(function (line) {
      var item = C.byId[line.id];
      var restaurant = item.roomService && C.restaurantById[item.restaurantId];
      if (restaurant && restaurants.indexOf(restaurant) < 0) restaurants.push(restaurant);
    });
    var reminderText = restaurants.length ? restaurants.map(function (restaurant) {
      return restaurant.name + ' · ' + restaurant.hours;
    }).join('; ') : 'Не забудьте оформить оставшийся заказ';
    var url = new URL(view.remainingCartHref || 'Cart' + (suffix || '') + '.html', location.href);
    url.searchParams.set('cartGroup', groups[0]);
    var href = url.pathname.slice(url.pathname.lastIndexOf('/') + 1) + url.search;
    var count = lines.reduce(function (sum, line) { return sum + line.count; }, 0);
    var total = C.cart.total(), quote = C.cart.hasQuote();
    var totalLabel = quote && !total ? 'По запросу' : C.money(total) + (quote ? ' + запрос' : '');
    function refresh() { comp.setState({remainingCartTick: (comp.state.remainingCartTick || 0) + 1}); }
    function close(restoreFocus) {
      comp.__remainingOpen = false;
      refresh();
      if (restoreFocus && comp.__remainingToggle) comp.__remainingToggle.focus({preventScroll: true});
    }
    return Object.assign({}, view, {
      remainingCartOn: true,
      remainingReminderOn: inline || comp.__remainingOpen,
      remainingItemsTabIndex: inline ? 0 : null,
      remainingExpanded: comp.__remainingOpen ? 'true' : 'false',
      remainingReminderTitle: inline ? 'remaining-cart-inline-title' : 'remaining-cart-title',
      remainingReminderText: reminderText,
      remainingToggleLabel: comp.__remainingOpen ? 'Скрыть оставшиеся товары' : 'Показать оставшиеся товары',
      remainingCount: count,
      remainingCountLabel: count + ' ' + C.plural(count, 'позиция', 'позиции', 'позиций'),
      remainingTotal: totalLabel,
      remainingShowTotal: groups.length === 1,
      remainingHref: href,
      remainingAria: 'Корзина: ' + count + ' ' + C.plural(count, 'позиция', 'позиции', 'позиций') + (groups.length === 1 ? ' на ' + totalLabel : ''),
      remainingStyle: '--remaining-accent: ' + view.accent + '; --remaining-on-accent: ' + view.accentText +
        '; --remaining-radius: ' + view.rBtnRound + '; --remaining-secondary-bg: ' + view.secBg +
        '; --remaining-secondary-text: ' + view.secText + '; --remaining-surface: ' + view.blockBg,
      remainingItems: lines.map(function (line) {
        var item = C.byId[line.id];
        var meta = item.roomService ? [C.restaurantById[item.restaurantId].name] : [C.DATE, line.time].filter(Boolean);
        meta.push(C.qtyWord(item.q.unit, line.qty));
        if (line.count > 1) meta.push(line.count + ' ' + C.plural(line.count, 'позиция', 'позиции', 'позиций'));
        return {id: item.id, name: item.name, img: item.img, meta: meta.join(' · '),
          sum: item.price === null ? 'По запросу' : item.price === 0 ? 'Бесплатно' : C.money(C.lineTotal(item, line.qty) * line.count)};
      }),
      closeRemainingReminder: function () { close(true); },
      toggleRemainingReminder: function () { comp.__remainingOpen = !comp.__remainingOpen; refresh(); },
      onRemainingKey: function (event) {
        if (event.key === 'Escape' && comp.__remainingOpen) {
          event.preventDefault(); event.stopPropagation(); close(true);
        }
      },
      setRemainingToggle: function (el) { comp.__remainingToggle = el; },
      setRemainingRoot: function (el) {
        if (!el) return;
        comp.__remainingRoot = el;
        if (comp.__remainingOutside) return;
        comp.__remainingOutside = function (event) {
          if (!inline && comp.__remainingOpen && comp.__remainingRoot && !comp.__remainingRoot.contains(event.target)) close(false);
        };
        comp.__remainingKey = function (event) {
          if (event.key !== 'Escape' || event.defaultPrevented || !comp.__remainingOpen) return;
          event.preventDefault();
          close(!!(comp.__remainingRoot && comp.__remainingRoot.contains(document.activeElement)));
        };
        document.addEventListener('pointerdown', comp.__remainingOutside, true);
        document.addEventListener('keydown', comp.__remainingKey);
      }
    });
  }
  window.RemainingCart = {values: values, destroy: destroy};
})();
