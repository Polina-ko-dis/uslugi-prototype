/* Nemchinovka content; the CAT catalog/cart contract is shared with the prototype. */
(function () {
  'use strict';
  var CATS = [{ id: 'services', name: 'Дополните проживание', filters: [] }];
  function images(name, count) { return Array.from({ length: count }, function (_, i) { return 'assets/' + name + '-' + (i + 1) + '.jpg'; }); }
  function quantity(unit, max) { return { label: unit === 'hour' ? 'Часы' : 'Гости', unit: unit, min: 1, max: max, per: true }; }
  var S = [
    { id: 'aqua-zone', cat: 'services', name: 'Посещение аква-зоны по сеансам', price: 1000, img: 'assets/aqua-zone-1.jpg', images: images('aqua-zone', 5), guests: '5+ лет', duration: '3 часа 45 минут', slots: ['10:00', '14:00', '18:00'], tariffs: { adults: 2000, children: 1000 }, q: quantity('guest', 15), desc: 'На территории аква-зоны расположены:\n– бассейн 11×4 м (глубина бассейна по всему периметру ~1,7 м);\n– сауна (90~100 °С);\n– хамам (55~60 °С);\n– зона отдыха с чайной станцией и СПА-кабинетом.\n\nДлительность 1 сеанса: 3 часа 40 минут. Сеансы проходят по расписанию.\n\nМаксимальная вместимость аква-зоны: до 15 человек на 1 сеанс.\n\nОбращаем Ваше внимание, что рекомендуемый возраст посещения общественного бассейна старше 3 лет, но администрацией комплекса не запрещено отдыхать в аква-зоне взрослым с детьми!\n\nМы стремимся обеспечивать Всем гостям и детям раннего возраста максимальную безопасность и комфорт в общественном бассейне.' },
    { id: 'billiards', cat: 'services', name: 'Бильярд', price: 2000, img: 'assets/billiards-1.jpg', images: images('billiards', 4), guests: '', duration: 'От 1 часа', slots: ['15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'], q: quantity('hour', 7), desc: 'Большой и просторный зал с эксклюзивным 12-футовым столом компании IMPERATOR для игры в русский бильярд. Стол изготовлен из ценных пород дерева и обтянут сукном IWAN SIMONS, шары бельгийской компании SALUC, широкий выбор киев.\n\nВ этом же зале расположены специальные столы для любителей игр «разума и фортуны»: стол с инкрустированной столешницей для ожесточенных шахматных баталий, стол для игры в нарды. Зона отдыха обставлена респектабельной мебелью.' },
    { id: 'cooking-class', cat: 'services', name: 'Кулинарный мастер класс по воскресеньям для детей 6+', price: 1000, img: 'assets/cooking-class-1.jpg', images: images('cooking-class', 1), guests: '', duration: '2 часа', slots: ['12:00'], q: quantity('guest', 10), weekday: 0, desc: 'Каждое воскресенье в ресторане отеля. Готовим: пиццу, лепим пельмешки и печем печеньки.' },
    { id: 'game-room', cat: 'services', name: 'Игровая комната', price: 1000, img: '', images: [], guests: '', duration: 'От 1 часа', slots: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00'], q: quantity('hour', 8), desc: 'Игровая комната расположена в лобби отеля на -1 этаже, в ней Вы можете найти стол для аэрохоккея, сразиться в настольный теннис и выяснить, кто из вас лучший футболист в настольном футболе. Также Вы сможете поиграть в настольные игры всей компанией.\n\nЧасы работы: круглосуточно.' }
  ];
  var byId = {};
  S.forEach(function (s) { byId[s.id] = s; });
  var catById = {};
  CATS.forEach(function (c) { catById[c.id] = c; c.items = S.filter(function (s) { return s.cat === c.id; }); });

  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b === 1) return one;
    if (b >= 2 && b <= 4) return few;
    return many;
  }
  function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽'; }
  function priceLabel(s) {
    if (s.price === null) return 'Цена по запросу';
    if (s.price === 0) return 'Бесплатно';
    var u = s.q.per ? ({ guest: ' / гость', hour: ' / час', day: ' / сутки', pcs: '' })[s.q.unit] : '';
    return money(s.price) + u;
  }
  function qtyWord(unit, n) {
    if (unit === 'guest') return n + ' ' + plural(n, 'гость', 'гостя', 'гостей');
    if (unit === 'hour') return n + ' ' + plural(n, 'час', 'часа', 'часов');
    if (unit === 'day') return n + ' ' + plural(n, 'сутки', 'суток', 'суток');
    return n + ' шт.';
  }
  function lineTotal(s, qty, options) {
    if (s.tariffs && options) return bound(options.adults, 0, 15) * s.tariffs.adults + bound(options.children, 0, 15) * s.tariffs.children;
    return s.price === null ? 0 : (s.q.per ? s.price * qty : s.price);
  }

  /* ---------- корзина ---------- */
  var KEY = 'uslugi-chain-next-cart-v1';
  var OKEY = 'uslugi-chain-next-order-v1';
  var DEFAULT = [{ key: 'billiards|2026-12-03|15:00|1', id: 'billiards', date: '2026-12-03', time: '15:00', qty: 1, count: 1 }];
  function bound(value, min, max) { value = Math.floor(Number(value)); return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min; }
  function validLines(value) { return Array.isArray(value) ? value.filter(function (l) { return l && byId[l.id] && typeof l.key === 'string'; }).map(function (l) { return Object.assign({}, l, { qty: bound(l.qty, byId[l.id].q.min, byId[l.id].q.max), count: bound(l.count, 1, 9) }); }) : []; }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var qs0 = new URLSearchParams(location.search);
  if (qs0.has('reset')) save(KEY, []);
  if (qs0.has('demo')) save(KEY, DEFAULT);
  var lines = validLines(load(KEY, []));
  var listeners = [];
  function emit() { save(KEY, lines); listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  var Cart = {
    lines: function () { return lines.slice(); },
    subscribe: function (f) { listeners.push(f); return function () { listeners = listeners.filter(function (g) { return g !== f; }); }; },
    add: function (id, time, qty, date, options) {
      var s = byId[id]; if (!s) return;
      time = time || (s.slots ? s.slots[0] : '');
      qty = bound(qty, s.q.min, s.q.max);
      date = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : '';
      if (s.tariffs && options) options = { adults: bound(options.adults, 0, 15), children: bound(options.children, 0, 15) }; else options = null;
      var key = id + '|' + date + '|' + time + '|' + qty + (options ? '|' + options.adults + '|' + options.children : '');
      var l = lines.find(function (x) { return x.key === key; });
      if (l) l.count = Math.min(9, l.count + 1); else lines.push({ key: key, id: id, date: date, time: time, qty: qty, options: options, count: 1 });
      emit();
    },
    setCount: function (key, n) {
      n = bound(n, 0, 9);
      lines = lines.map(function (l) { return l.key === key ? Object.assign({}, l, { count: n }) : l; }).filter(function (l) { return l.count > 0; });
      emit();
    },
    countOf: function (id) { return lines.reduce(function (a, l) { return a + (l.id === id ? l.count : 0); }, 0); },
    count: function () { return lines.reduce(function (a, l) { return a + l.count; }, 0); },
    total: function () { return lines.reduce(function (a, l) { return a + lineTotal(byId[l.id], l.qty, l.options) * l.count; }, 0); },
    hasQuote: function () { return lines.some(function (l) { return byId[l.id].price === null; }); },
    placeOrder: function () {
      var order = { no: String(482317105 + Math.floor(Math.random() * 900)) + '-1', lines: lines.slice(), total: Cart.total(), quote: Cart.hasQuote() };
      save(OKEY, order);
      lines = [];
      emit();
      return order;
    },
    lastOrder: function () { return load(OKEY, null); },
    demoOrder: function () {
      var t = DEFAULT.reduce(function (a, l) { return a + lineTotal(byId[l.id], l.qty, l.options) * l.count; }, 0);
      return { no: '482317105-1', lines: DEFAULT, total: t };
    },
    reset: function () { lines = DEFAULT.map(function (l) { return Object.assign({}, l); }); emit(); }
  };
  window.addEventListener('storage', function (e) { if (e.key === KEY) { lines = validLines(load(KEY, [])); listeners.forEach(function (f) { f(); }); } });

  window.CAT = {
    cats: CATS, services: S, byId: byId, catById: catById,
    money: money, plural: plural, priceLabel: priceLabel, qtyWord: qtyWord, lineTotal: lineTotal,
    DATE: 'Пн, 14 декабря',
    cart: Cart
  };
})();
