/* Общая логика страниц прототипа. */
(function () {
  'use strict';
  if (!document.body || document.body.getAttribute('data-collection-drag') !== 'mouse') return;
  var drag = null, blockedRow = null, clickTimer;
  var style = document.createElement('style');
  style.textContent = '.pop-row,.chain-city-tabs{cursor:grab}.pop-row a{cursor:inherit}.chain-city-tabs>.chip{cursor:inherit!important}.pop-row img{-webkit-user-drag:none}.pop-row,.pop-row *,.chain-city-tabs,.chain-city-tabs *{-webkit-user-select:none;user-select:none}.pop-row[data-dragging],.chain-city-tabs[data-dragging]{scroll-snap-type:none;scroll-behavior:auto}.pop-row[data-dragging],.pop-row[data-dragging] *,.chain-city-tabs[data-dragging],.chain-city-tabs[data-dragging] *{cursor:grabbing!important}';
  document.head.appendChild(style);

  function rowOf(target) {
    return target && target.closest ? target.closest('.pop-row, .chain-city-tabs, .cart-delivery-time__chips') : null;
  }
  function clearClick() {
    clearTimeout(clickTimer);
    blockedRow = null;
  }
  function endDrag(event) {
    if (!drag || (event && event.pointerId != null && event.pointerId !== drag.id)) return;
    var previous = drag;
    drag = null;
    previous.row.removeAttribute('data-dragging');
    if (previous.row.hasPointerCapture(previous.id)) previous.row.releasePointerCapture(previous.id);
    if (previous.moved) {
      blockedRow = previous.row;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(clearClick, 350);
    }
  }

  document.addEventListener('pointerdown', function (event) {
    clearClick();
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.isPrimary === false ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    var row = rowOf(event.target);
    if (!row || row.scrollWidth <= row.clientWidth) return;
    drag = { row: row, id: event.pointerId, x: event.clientX, y: event.clientY, left: row.scrollLeft, moved: false };
  }, true);

  document.addEventListener('pointermove', function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!(event.buttons & 1)) { endDrag(event); return; }
    var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
      drag.moved = true;
      drag.row.setAttribute('data-dragging', 'true');
      drag.row.setPointerCapture(drag.id);
    }
    event.preventDefault();
    drag.row.scrollLeft = drag.left - dx;
  }, { capture: true, passive: false });

  document.addEventListener('pointerup', endDrag, true);
  document.addEventListener('pointercancel', endDrag, true);
  document.addEventListener('lostpointercapture', endDrag, true);
  window.addEventListener('blur', endDrag);

  document.addEventListener('click', function (event) {
    if (!blockedRow || event.detail === 0 || !blockedRow.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clearClick();
  }, true);
  document.addEventListener('dragstart', function (event) {
    if (rowOf(event.target)) event.preventDefault();
  }, true);
})();

(function () {
  'use strict';
  var C = window.CAT;
  var qs = new URLSearchParams(location.search);
  var P = {};
  P.qs = qs;
  P.base = {
    redesignVals() {
      var version = window.ChainVersion, on = version.enabled, network = version.networkEnabled !== false;
      return {
        networkAria: network ? 'true' : 'false',
        toggleNetwork: version.toggleNetwork,
        networkTrack: 'position: relative; width: 34px; height: 18px; border-radius: 999px; background: ' + (network ? this.acc() : '#C9C9CE'),
        networkKnob: 'position: absolute; top: 2px; left: ' + (network ? '18px' : '2px') + '; width: 14px; height: 14px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,.25)',
        redesignAria: on ? 'true' : 'false',
        toggleRedesign: version.toggle,
        redesignTrack: 'position: relative; width: 34px; height: 18px; border-radius: 999px; background: ' + (on ? this.acc() : '#C9C9CE'),
        redesignKnob: 'position: absolute; top: 2px; left: ' + (on ? '18px' : '2px') + '; width: 14px; height: 14px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,.25)'
      };
    },
    headerControlStyle(open) {
      var theme = this.theme(), radius = theme.radiusBtn;
      return 'height: 44px; padding: 0 10px 0 12px; border: 0; border-radius: ' + (radius == null ? 999 : radius) + 'px; font: inherit; font-size: 14px; line-height: 16px; font-weight: 600; letter-spacing: -0.5px; display: flex; align-items: center; gap: 6px; cursor: pointer; ' + (open ? 'background: ' + theme.accentBg + '; color: ' + theme.accentText : 'background: #F4F3EF; color: var(--tx)');
    },
    hotelMenuVals() {
      var self = this, open = !!this.state.hotelMenu, selected = this.state.hotelId || 1;
      var names = ['Отель 1', 'Отель 2 с довольно таки длинным названием', 'Отель 3', 'Отель 4'];
      function focusTrigger() {
        var trigger = self.hotelControlEl && self.hotelControlEl.querySelector('.hotel-menu__trigger');
        if (trigger) trigger.focus();
      }
      function close(restoreFocus) {
        self.setState({ hotelMenu: false });
        if (restoreFocus) focusTrigger();
      }
      function show(index) {
        self.setState({ hotelMenu: true, menu: false });
        Promise.resolve().then(function () {
          var items = self.hotelControlEl && self.hotelControlEl.querySelectorAll('[role="menuitemradio"]');
          if (items && items[index]) items[index].focus();
        });
      }
      return {
        hotelName: names[selected - 1],
        hotelMenuOpen: open,
        hotelMenuExpanded: open ? 'true' : 'false',
        hotelControlStyle: this.headerControlStyle(open),
        hotelChevronStyle: 'transition: transform .2s; transform: rotate(' + (open ? '180' : '0') + 'deg)',
        toggleHotelMenu: function () { if (open) close(true); else show(selected - 1); },
        hotelOptions: [1, 2, 3, 4].map(function (id) {
          return {
            name: names[id - 1], selected: id === selected, checked: id === selected ? 'true' : 'false',
            pick: function () { self.setState({ hotelId: id, hotelMenu: false }); focusTrigger(); }
          };
        }),
        setHotelControl: function (el) {
          self.hotelControlEl = el;
          if (self.__hotelOutside) return;
          self.__hotelOutside = function (event) {
            if (self.state.hotelMenu && self.hotelControlEl && !self.hotelControlEl.contains(event.target)) close(false);
          };
          document.addEventListener('pointerdown', self.__hotelOutside, true);
        },
        onHotelMenuBlur: function (event) {
          if (open && !event.currentTarget.contains(event.relatedTarget)) close(false);
        },
        onHotelMenuKey: function (event) {
          if (event.key === 'Escape' && open) { event.preventDefault(); close(true); return; }
          if (event.key === 'Tab' && open) { close(false); return; }
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          if (!open) { show(event.key === 'ArrowUp' || event.key === 'End' ? 3 : 0); return; }
          var items = self.hotelControlEl.querySelectorAll('[role="menuitemradio"]');
          var current = Array.prototype.indexOf.call(items, document.activeElement);
          var next = event.key === 'Home' ? 0 : event.key === 'End' ? 3 : (current + (event.key === 'ArrowUp' ? 3 : 1)) % 4;
          items[next].focus();
        }
      };
    },
    hdr() {
    const st = this.state || {};
    const open = st.menu ?? (this.props.showMenu ?? false);
    const cur = st.cur || 'RUB';
    const lang = st.lang || 'ru';
    const item = 'width: 100%; min-height: 44px; padding: 0 10px; border: 0; border-radius: 14px; font: inherit; font-size: 16px; line-height: 24px; font-weight: 400; color: #15161A; display: flex; align-items: center; gap: 10px; text-align: left; cursor: pointer; ';
    const curList = [['RUB', '₽'], ['USD', '$'], ['EUR', '€'], ['KZT', '₸']];
    const langList = [['ru', 'Русский', 'RU'], ['en', 'English', 'EN'], ['de', 'Deutsch', 'DE'], ['zh', '中文', 'ZH']];
    const on = 'background: #F4F3EF; font-weight: 600';
    const off = 'background: transparent; font-weight: 400';
    const curs = curList.map(([code, sym]) => ({ code, sym, sel: code === cur, style: item + (code === cur ? on : off), pick: () => this.setState({ cur: code }) }));
    const langs = langList.map(([id, name]) => ({ name, sel: id === lang, style: item + (id === lang ? on : off), pick: () => this.setState({ lang: id }) }));
    return {
    menuOpen: open,
    menuExpanded: open ? 'true' : 'false',
    toggleMenu: () => this.setState({ menu: !open }),
    curs, langs,
    curSym: curList.find((c) => c[0] === cur)[1],
    langCode: langList.find((l) => l[0] === lang)[2],
    globeStyle: 'height: 44px; padding: 0 10px 0 12px; border: 0; border-radius: 999px; font: inherit; font-size: 14px; line-height: 16px; font-weight: 600; letter-spacing: -0.5px; display: flex; align-items: center; gap: 6px; cursor: pointer; ' + (open ? 'background: #15161A; color: #FFFFFF' : 'background: #F4F3EF; color: #15161A'),
    chevStyle: 'transition: transform .2s; transform: rotate(' + (open ? '180' : '0') + 'deg)'
    };
    },
    icPalette() {
    const acc = this.props.accent ?? '#3355F0';
    const toHsl = (hex) => { const n = parseInt(hex.replace('#', ''), 16); const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s * 100, l * 100]; };
    const toHex = (h, s, l) => { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join(''); };
    const pw = (v, from, to) => v <= from ? (from ? v * to / from : to) : to + (v - from) * (100 - to) / (100 - from);
    const A = toHsl('#1B5EB2'), B = toHsl(acc);
    const list = '002e6a 062b5d 083b82 0d468c 1251a0 155eaf 1b5eb2 233247 3076d4 3a86d2 559fff 6eadff 99c9f7 a0caff d8e9ff e8f2ff eaf5ff eaf6ff'.split(' ');
    return 'display: contents; ' + list.map((hx) => { const c = toHsl(hx); const h = (c[0] + B[0] - A[0] + 360) % 360; return '--ic' + hx + ': ' + toHex(h, pw(c[1], A[1], B[1]), pw(c[2], A[2], B[2])); }).join('; ');
    },
    bindCart() {
      var self = this;
      this.__unsub = C.cart.subscribe(function () { self.setState({ tick: (self.state.tick || 0) + 1 }); });
    }
  };
  P.mix = function (Cls) {
    Object.keys(P.base).forEach(function (k) { if (!Cls.prototype[k]) Cls.prototype[k] = P.base[k]; });
    var mount = Cls.prototype.componentDidMount;
    Cls.prototype.componentDidMount = function () { this.bindCart(); if (mount) mount.call(this); };
    var un = Cls.prototype.componentWillUnmount;
    Cls.prototype.componentWillUnmount = function () {
      if (this.__unsub) this.__unsub();
      if (P.clearCartTabs) P.clearCartTabs(this);
      if (P.clearDeliveryClock) P.clearDeliveryClock(this);
      if (this.__hotelOutside) document.removeEventListener('pointerdown', this.__hotelOutside, true);
      if (un) un.call(this);
    };
    return Cls;
  };
  /* контекст: откуда открыт экран */
  P.ctx = function () {
    var c = qs.get('c');
    var from = qs.get('from') || (c ? 'cat' : 'main');
    if (!C.catById[c]) c = from === 'cat' ? 'banya' : null;
    return { from: from, c: c };
  };
  P.fromQS = function (from, c) { return from === 'cat' && c ? 'from=cat&c=' + c : 'from=main'; };
  P.home = function (S) { return 'Main' + S + '.html'; };
  P.catHref = function (S, c) { return 'Main' + S + '.html?c=' + c; };
  P.backHref = function (S, ctx) { return ctx.from === 'cat' && ctx.c ? P.catHref(S, ctx.c) : P.home(S); };
  P.svcHref = function (S, id, from, c) { return 'Service' + S + '.html?s=' + id + '&' + P.fromQS(from, c); };
  P.cartSummaryVals = function () {
    var n = C.cart.count(), t = C.cart.total();
    var label = n + ' ' + C.plural(n, 'услуга', 'услуги', 'услуг');
    var groups = new Set(C.cart.lines().map(function (line) { return C.orderGroupOf(line.id); }));
    var showTotal = groups.size <= 1;
    return {
      hasCart: n > 0, cartCount: n, cartLabel: label, cartTotal: C.money(t),
      cartShowTotal: showTotal,
      cartBadgePadding: showTotal ? '0 16px 0 6px' : '0 6px',
      cartAria: 'Корзина: ' + label + (showTotal ? ' на ' + C.money(t) : '')
    };
  };
  P.cartVals = function (S, from, c) {
    return Object.assign(P.cartSummaryVals(), {cartHref: 'Cart' + S + '.html?' + P.fromQS(from, c)});
  };
  P.card = function (s, S, from, c) {
    var n = C.cart.countOf(s.id);
    return {
      id: s.id, name: s.short && S === '' ? s.name : s.name, img: s.img,
      href: P.svcHref(S, s.id, from, c),
      guests: s.guests, duration: s.duration,
      hasPrice: s.price !== null, noPrice: s.price === null,
      priceLabel: s.price === 0 ? 'Бесплатно' : (s.price === null ? '' : C.money(s.price)),
      inCart: n > 0, inCartQty: n,
      add: function () { C.cart.add(s.id); }
    };
  };
  P.go = function (url) { location.href = url; };
  /* A/B-тест: ?ab=a|b включает вариант (запоминается), ?ab=off выключает.
     В тесте — дефолтная тема без фото и без демо-панели. */
  P.ab = (function () {
    var v = qs.get('ab');
    try {
      if (v === 'a' || v === 'b') localStorage.setItem('uslugi-chain-ab', v);
      else if (v === 'off') localStorage.removeItem('uslugi-chain-ab');
      v = localStorage.getItem('uslugi-chain-ab');
    } catch (e) { v = v === 'a' || v === 'b' ? v : null; }
    return v === 'a' || v === 'b' ? v : null;
  })();
  /* Расположение подборки: ?pop=2|3 (запоминается), ?pop=1 возвращает основной вариант. */
  P.pop = (function () {
    var v = qs.get('pop');
    try {
      if (v === '2' || v === '3') localStorage.setItem('uslugi-chain-pop', v);
      else if (v === '1' || v === 'off') localStorage.removeItem('uslugi-chain-pop');
      v = localStorage.getItem('uslugi-chain-pop');
    } catch (e) { v = v === '2' || v === '3' ? v : null; }
    return v === '2' || v === '3' ? v : null;
  })();
  var AB_LS = { 'uslugi-chain-theme': 'default', 'uslugi-chain-scope': 'accent', 'uslugi-chain-photo': '0' };
  P.lsGet = function (k) {
    if (P.ab && k in AB_LS) return AB_LS[k];
    try { return localStorage.getItem(k); } catch (e) { return null; }
  };
  if (P.ab) {
    var st = document.createElement('style');
    st.textContent = '[aria-label="Демо-настройки"],.prototype-settings-trigger{display:none!important}';
    document.head.appendChild(st);
  }
  window.P = P;
})();

/* ---------- данные экранов ---------- */
(function () {
  'use strict';
  var C = window.CAT, P = window.P;
  var LIMIT = { '': 4, Tablet: 3, Desktop: 4 };

  P.mainVals = function (comp, S) {
    var q = ((comp.state && comp.state.query) || '').trim().toLowerCase();
    var items = C.services.filter(function (s) { return !q || s.name.toLowerCase().indexOf(q) >= 0; })
      .map(function (s) { return P.card(s, S, 'main'); });
    return Object.assign({ items: items, noResults: items.length === 0 }, P.cartVals(S, 'main'));
  };

  P.catVals = function (comp, S) {
    var ctx = P.ctx();
    var cat = C.catById[ctx.c] || C.catById.banya;
    var cur = (comp.state && comp.state.filter) || 'all';
    var base = 'flex: none; height: 36px; padding: 0 14px; border-radius: 999px; font: inherit; font-size: 14px; line-height: 20px; font-weight: 400; cursor: pointer; transition: background .2s, color .2s, border-color .2s; ';
    var list = [['all', 'Все']].concat(cat.filters.map(function (f) { return [f, f]; }));
    var filters = list.map(function (p) {
      return {
        label: p[1], pressed: cur === p[0] ? 'true' : 'false',
        pick: function () { comp.setState({ filter: p[0] }); },
        style: base + (cur === p[0] ? 'border: 1px solid #C9D6FF; background: #E6EDFF; color: #2440C8; font-weight: 600' : 'border: 1px solid #E4E2DC; background: #FFFFFF; color: #3F4147; font-weight: 400')
      };
    });
    var items = cat.items.filter(function (s) { return cur === 'all' || s.tag === cur; }).map(function (s) { return P.card(s, S, 'cat', cat.id); });
    if (typeof document !== 'undefined' && comp.__isPage) document.title = cat.name + ' — Cosmos';
    return Object.assign({
      catName: cat.name, filters: filters, hasFilters: cat.filters.length > 0, items: items,
      homeHref: P.home(S)
    }, P.cartVals(S, 'cat', cat.id));
  };

  P.svcVals = function (comp, S) {
    var ctx = P.ctx();
    var s = C.byId[P.qs.get('s')] || C.byId['banya-master'];
    var st = comp.state;
    var slot = st.slot || (s.slots ? s.slots[0] : '');
    var qty = st.qty || s.q.min;
    var base = 'height: 48px; border-radius: 14px; font: inherit; font-size: 16px; line-height: 20px; font-weight: 600; letter-spacing: -0.5px; cursor: pointer; ';
    var slots = (s.slots || []).map(function (label) {
      return {
        label: label,
        pick: function () { comp.setState({ slot: label }); },
        style: base + (slot === label ? 'border: 1.5px solid #15161A; background: #15161A; color: #FFFFFF' : 'border: 1.5px solid #E4E2DC; background: #FFFFFF; color: #15161A')
      };
    });
    var hint = s.q.unit === 'guest' ? (s.q.min > 1 ? 'Минимум ' + C.qtyWord('guest', s.q.min) : 'До ' + C.qtyWord('guest', s.q.max))
      : s.q.unit === 'pcs' ? 'До ' + s.q.max + ' шт.' : 'Минимум ' + C.qtyWord(s.q.unit, s.q.min);
    var total = C.lineTotal(s, qty);
    var parts = [C.qtyWord(s.q.unit, qty)];
    if (slot) parts.push(slot);
    var back = P.backHref(S, ctx);
    if (typeof document !== 'undefined' && comp.__isPage) document.title = s.name + ' — Cosmos';
    return {
      svc: s, hasSlots: slots.length > 0, slots: slots, qty: qty,
      qLabel: s.q.label, qHint: hint,
      summary: parts.join(' · '),
      total: s.price === null ? 'По запросу' : (s.price === 0 ? 'Бесплатно' : C.money(total)),
      ctaLabel: s.price === null ? 'Запросить стоимость' : 'Добавить в корзину',
      backHref: back,
      fromCat: ctx.from === 'cat', fromMain: ctx.from !== 'cat',
      inc: function () { comp.setState({ qty: Math.min(s.q.max, qty + 1) }); },
      dec: function () { comp.setState({ qty: Math.max(s.q.min, qty - 1) }); },
      addToCart: function () { C.cart.add(s.id, slot, qty); P.go(back); }
    };
  };

  P.setCartGroup = function (comp, id) {
    var url = new URL(location.href);
    url.searchParams.set('cartGroup', id);
    P.qs.set('cartGroup', id);
    history.replaceState(null, '', url.href);
    comp.setState({cartGroup: id});
  };

  // Keep the nearest clipped pill recognizable instead of leaving a thin sliver.
  P.cartTabScrollTarget = function (viewport, items, current, max) {
    function clamp(value) { return Math.max(0, Math.min(max, value)); }
    function readable(position) {
      var partial = false, hidden = false;
      return items.every(function (item) {
        var visible = Math.max(0, Math.min(item.left + item.width, position + viewport) - Math.max(item.left, position));
        if (visible <= 0.01) { hidden = true; return true; }
        if (visible >= item.width - 0.01) return true;
        partial = true;
        return visible + 0.01 >= Math.ceil(item.width * 0.1);
      }) && (!hidden || partial);
    }
    current = clamp(current);
    if (readable(current)) return current;
    var candidates = [0, max];
    items.forEach(function (item) {
      var peek = Math.ceil(item.width * 0.1);
      [item.left + peek - viewport, item.left + item.width - peek,
        item.left + item.width, item.left - viewport].forEach(function (edge) {
        candidates.push(clamp(Math.floor(edge) - 1), clamp(Math.floor(edge)), clamp(Math.ceil(edge)), clamp(Math.ceil(edge) + 1));
      });
    });
    candidates.sort(function (a, b) { return Math.abs(a - current) - Math.abs(b - current); });
    return candidates.find(readable) ?? current;
  };
  P.fitCartTabs = function (row, revealSelected) {
    var bounds = row.getBoundingClientRect();
    if (!bounds.width) return;
    var tabs = Array.from(row.querySelectorAll('[role="tab"]'));
    if (revealSelected) {
      var selected = tabs.find(function (tab) { return tab.getAttribute('aria-selected') === 'true'; });
      var rect = selected && selected.getBoundingClientRect();
      if (rect && (rect.left < bounds.left || rect.right > bounds.right)) row.scrollLeft += rect.left - bounds.left - 16;
    }
    var current = row.scrollLeft;
    var items = tabs.map(function (tab) {
      var rect = tab.getBoundingClientRect();
      return {left: rect.left - bounds.left + current, width: rect.width};
    });
    var target = P.cartTabScrollTarget(bounds.width, items, current, Math.max(0, row.scrollWidth - row.clientWidth));
    if (Math.abs(target - current) > 0.5) row.scrollLeft = target;
  };
  P.clearCartTabs = function (comp) {
    if (comp.__cartTabsObserver) comp.__cartTabsObserver.disconnect();
    if (comp.__cartTabsFrame != null && window.cancelAnimationFrame) window.cancelAnimationFrame(comp.__cartTabsFrame);
    comp.__cartTabsObserver = null; comp.__cartTabsFrame = null; comp.__cartTabsRow = null;
  };
  P.bindCartTabs = function (comp, row) {
    if (!row) return;
    if (comp.__cartTabsRow !== row) P.clearCartTabs(comp);
    comp.__cartTabsRow = row;
    function schedule() {
      if (comp.__cartTabsFrame != null && window.cancelAnimationFrame) window.cancelAnimationFrame(comp.__cartTabsFrame);
      function fit() {
        comp.__cartTabsFrame = null;
        if (row.isConnected !== false) P.fitCartTabs(row, true);
      }
      if (window.requestAnimationFrame) comp.__cartTabsFrame = window.requestAnimationFrame(fit);
      else fit();
    }
    if (window.ResizeObserver) {
      if (!comp.__cartTabsObserver) comp.__cartTabsObserver = new ResizeObserver(schedule);
      comp.__cartTabsObserver.disconnect();
      comp.__cartTabsObserver.observe(row);
      row.querySelectorAll('[role="tab"]').forEach(function (tab) { comp.__cartTabsObserver.observe(tab); });
    }
    schedule();
  };

  P.deliveryTimeLabel = function (value, now) {
    if (!value) return 'По готовности';
    var date = new Date(value), today = now || new Date();
    var time = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
    if (date.toDateString() === today.toDateString()) return time;
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    return (date.toDateString() === tomorrow.toDateString() ? 'Завтра' : date.toLocaleDateString('ru-RU')) + ', ' + time;
  };
  P.cartPageVals = function (comp, S) {
    var ctx = P.ctx();
    var lines = C.cart.lines();
    var items = lines.map(function (l) {
      var s = C.byId[l.id];
      var meta = s.roomService ? [] : [C.DATE];
      if (l.time) meta.push(l.time);
      meta.push(C.qtyWord(s.q.unit, l.qty));
      var sum = s.price === null ? 'По запросу' : (s.price === 0 ? 'Бесплатно' : C.money(C.lineTotal(s, l.qty) * l.count));
      return {
        id: l.id,
        name: s.name + (l.count > 1 ? ' × ' + l.count : ''), meta: meta.join(' · '), sum: sum,
        thumb: 'width: 64px; height: 64px; border-radius: 14px; background: #E4E2DC url(' + s.img + ') center / cover no-repeat',
        remove: function () { C.cart.setCount(l.key, 0); }
      };
    });
    var n = C.cart.count();
    var foodRestaurants = C.restaurants.filter(function (restaurant) {
      return lines.some(function (line) { return C.byId[line.id].restaurantId === restaurant.id; });
    });
    var groups = foodRestaurants.map(function (restaurant) {
      return {id: restaurant.cartGroupId, restaurantId: restaurant.id, roomService: true,
        title: foodRestaurants.length > 1 ? restaurant.name : 'Заказ в номер',
        subtitle: restaurant.name + ' · Доставка 20–30 мин', bookLabel: 'Заказать в номер'};
    }).concat([
      {id: 'services', title: 'Другие услуги', subtitle: '', bookLabel: 'Забронировать услуги'}
    ]).map(function (group) {
      var selected = lines.filter(function (l) { return C.orderGroupOf(l.id) === group.id; });
      var count = selected.reduce(function (a, l) { return a + l.count; }, 0);
      var total = selected.reduce(function (a, l) { return a + C.lineTotal(C.byId[l.id], l.qty) * l.count; }, 0);
      var quote = selected.some(function (l) { return C.byId[l.id].price === null; });
      return Object.assign({}, group, {
        tabId: 'cart-tab-' + group.id, panelId: 'cart-panel-' + group.id,
        count: count, countLabel: count + ' ' + C.plural(count, 'позиция', 'позиции', 'позиций'),
        hasSubtitle: !!group.subtitle,
        total: C.money(total) + (quote ? ' + запрос' : ''),
        items: items.filter(function (item) { return C.orderGroupOf(item.id) === group.id; }),
        book: function () {
          var deliveryAt = group.roomService && P.cartDeliveryTime ? P.cartDeliveryTime(group.id) : null;
          var payment = P.cartPaymentMethod ? P.cartPaymentMethod(group.id) : 'paid';
          if (!C.cart.placeOrder(group.id, deliveryAt, payment)) return;
          if (P.clearCartPayment) P.clearCartPayment(group.id);
          if (group.roomService && P.clearCartDeliveryTime) P.clearCartDeliveryTime(group.id);
          P.go('Success' + S + '.html');
        }
      });
    }).filter(function (group) { return group.count > 0; });
    var currentRestaurant = C.restaurantById[P.qs.get('restaurant')];
    var requestedGroup = comp.state && comp.state.cartGroup || P.qs.get('cartGroup') || currentRestaurant && currentRestaurant.cartGroupId;
    var activeGroup = groups.find(function (group) { return group.id === requestedGroup; }) || groups[0];
    function selectGroup(id) {
      comp.__cartTabFocus = id;
      comp.__cartScrollReset = true;
      P.setCartGroup(comp, id);
    }
    var hasTabs = groups.length > 1;
    if (!hasTabs) P.clearCartTabs(comp);
    var tabs = groups.map(function (group, index) {
      var selected = group === activeGroup;
      return {
        id: group.tabId, panelId: group.panelId, title: group.title,
        selected: selected ? 'true' : 'false', tabIndex: selected ? 0 : -1,
        className: 'cart-tabs__tab' + (selected ? ' cart-tabs__tab--active' : ''),
        pick: function () { selectGroup(group.id); },
        setEl: function (el) {
          if (el && comp.__cartTabFocus === group.id) { comp.__cartTabFocus = null; el.focus(); }
          if (el && selected && el.parentElement) {
            var row = el.parentElement, rect = el.getBoundingClientRect(), bounds = row.getBoundingClientRect();
            if (rect.left < bounds.left || rect.right > bounds.right) row.scrollLeft += rect.left - bounds.left - 16;
          }
        },
        onKey: function (event) {
          var next;
          if (event.key === 'ArrowRight') next = (index + 1) % groups.length;
          else if (event.key === 'ArrowLeft') next = (index + groups.length - 1) % groups.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = groups.length - 1;
          else return;
          event.preventDefault();
          selectGroup(groups[next].id);
        }
      };
    });
    return {
      items: items, groups: groups, empty: items.length === 0, notEmpty: items.length > 0, count: n,
      showCartTabs: hasTabs, cartTabs: hasTabs ? tabs : [], activeGroups: activeGroup ? [activeGroup] : [],
      setCartTabs: function (row) { P.bindCartTabs(comp, row); },
      onCartTabsScrollEnd: function (event) { P.fitCartTabs(event.currentTarget, false); },
      cartPanelRole: hasTabs ? 'tabpanel' : 'region',
      cartPanelLabelledBy: hasTabs && activeGroup ? activeGroup.tabId : null,
      cartPanelLabel: !hasTabs && activeGroup ? activeGroup.title : null,
      isRoomService: !!activeGroup && !!activeGroup.roomService,
      showGuest: !activeGroup || !activeGroup.roomService,
      setCartContent: function (el) {
        if (el && comp.__cartScrollReset) { el.scrollTop = 0; comp.__cartScrollReset = false; }
      },
      countLabel: n + ' ' + C.plural(n, 'услуга', 'услуги', 'услуг'),
      total: C.money(C.cart.total()) + (C.cart.hasQuote() ? ' + запрос' : ''),
      backHref: P.backHref(S, ctx),
      fromCat: ctx.from === 'cat', fromMain: ctx.from !== 'cat',
      book: function () { if (!C.cart.count()) return; C.cart.placeOrder(); P.go('Success' + S + '.html'); }
    };
  };

  P.successVals = function (comp, S) {
    var o = comp && comp.__ordersOrder || (window.OrderTracking ? OrderTracking.receiptOrder() : C.cart.lastOrder()) || C.cart.demoOrder();
    var restaurant = C.restaurantById[o.restaurantId];
    var lines = (o.lines || []).filter(function (l) { return C.byId[l.id]; }).map(function (l) {
      var s = C.byId[l.id];
      var duration = /^(От|С |До |За |Доставка|Заказ|Действует|Подача|На всё)/.test(s.duration || '') ? '' : s.duration;
      var sum = s.price === null ? 'По запросу' : (s.price === 0 ? 'Бесплатно' : C.money(C.lineTotal(s, l.qty) * l.count));
      return {
        img: s.img, name: s.name + (l.count > 1 ? ' × ' + l.count : ''),
        properties: s.roomService ? [C.restaurantById[s.restaurantId].name, C.qtyWord(s.q.unit, l.qty), 'Когда принести: ' + P.deliveryTimeLabel(o.deliveryAt)] : [C.DATE, l.time, C.qtyWord(s.q.unit, l.qty), duration].filter(Boolean),
        price: sum.replace(/\s*₽$/, ''),
        currency: s.price > 0 ? '₽' : ''
      };
    });
    var cartHref = 'Cart' + (S || '') + '.html';
    var remainingHref = P.chainHref ? P.chainHref(cartHref, P.chainHotel) : cartHref;
    return {
      orderNo: o.no, orderLines: lines, orderTotal: C.money(o.total || 0), hasLines: lines.length > 0,
      orderConfirmedTitle: restaurant ? restaurant.orderTitle + ' подтвержден' : 'Заказ подтвержден',
      hasRemainingCart: C.cart.count() > 0,
      remainingCartHref: remainingHref,
      confirmationBackHref: C.cart.count() > 0 ? remainingHref : P.home(S || ''),
      confirmationBackLabel: 'Вернуться к услугам'
    };
  };
})();
