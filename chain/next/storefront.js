/* Shared presentation/state for the legacy storefront. CAT and DC remain public. */
(function () {
  'use strict';
  const C = window.CAT;
  const read = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(new Date());
  const dateObject = value => new Date(value + 'T12:00:00Z');
  const iso = date => date.toISOString().slice(0, 10);
  const plusDays = (value, n) => { const date = dateObject(value); date.setUTCDate(date.getUTCDate() + n); return iso(date); };
  const dateLabel = value => dateObject(value).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const allowed = (service, date) => date >= today && date <= plusDays(today, 14) && (service.weekday == null || dateObject(date).getUTCDay() === service.weekday);
  const firstDate = service => { let date = service.id === 'billiards' ? plusDays(today, 1) : today; while (!allowed(service, date) && date < plusDays(today, 14)) date = plusDays(date, 1); return date; };
  const hotels = [
    { id: '1', city: 'Санкт-Петербург', name: 'Marata', description: 'Исторический центр Санкт-Петербурга' },
    { id: '2', city: 'Санкт-Петербург', name: 'Hoshimina', description: 'Шаговая доступность от метро' },
    { id: '3', city: 'Москва', name: 'Mitino', description: 'Рядом МВЦ Крокус Экспо' },
    { id: '4', city: 'Москва', name: 'Botanica', description: 'Рядом ВДНХ и Ботанический сад' },
    { id: '5', city: 'Москва', name: 'Technopark', description: 'Напротив парка развлечений «Остров мечты»' },
    { id: '6', city: 'Нижний Новгород', name: 'Volga', description: 'У набережной Волги' },
    { id: '7', city: 'Нижний Новгород', name: 'Strelka', description: 'Рядом со слиянием Оки и Волги' },
    { id: '8', city: 'Нижний Новгород', name: 'Pokrovka — апарт-отель в историческом центре Нижнего Новгорода', description: 'В центре, у пешеходной Большой Покровской' },
    { id: '9', city: 'Нижний Новгород', name: 'Sormovo', description: 'Тихий район рядом с парком' },
    { id: '10', city: 'Казань', name: 'Kazanka', description: 'У набережной Казанки' },
    { id: '11', city: 'Казань', name: 'Bulak', description: 'В центре, рядом с каналом Булак' },
    { id: '12', city: 'Казань', name: 'Zilant', description: 'Рядом с Казанским кремлём' },
    { id: '13', city: 'Казань', name: 'Dubrava', description: 'Зелёный район у Дубравного леса' },
    { id: '14', city: 'Новосибирск', name: 'Ob', description: 'Рядом с набережной Оби' },
    { id: '15', city: 'Новосибирск', name: 'Akadem', description: 'Среди сосен Академгородка' },
    { id: '16', city: 'Новосибирск', name: 'Central', description: 'В центре, рядом с площадью Ленина' },
    { id: '17', city: 'Новосибирск', name: 'Zaeltsovsky', description: 'У Заельцовского парка' }
  ];
  const rememberedHotelId = read('uslugi-chain-next-hotel', '');
  const networkEnabled = window.ChainVersion.networkEnabled !== false;
  const initialHotelPicker = networkEnabled && document.body.dataset.page === 'main';
  const skeletonCards = Array.from({ length: 5 }, (_, id) => ({ id }));
  const themes = {
    nemchinovka: { name: 'Немчиновка-парк', accent: '134,78,75', logo: 'assets/yes-logo.png' },
    default: { name: 'Дефолтный', accent: '27,94,178', radius: '8px', font: 'Arial,sans-serif', logo: '../assets/71f2b8ba869ca24ce665ae6a8b5d5182.svg' },
    cosmos: { name: 'Cosmos', accent: '0,165,181', radius: '4px', font: 'Arial,sans-serif', logo: '../assets/e61c0e74ae9b8b9fc548604cdf741b10.png' },
    ohta: { name: 'Охта Парк', accent: '0,103,56', radius: '20px', font: 'Arial,sans-serif', logo: '../assets/49695d9890919d24f3b1c1a6d0a47f86.svg' },
    territoria: { name: 'Территория', accent: '152,110,97', radius: '0px', font: 'Arial,sans-serif', logo: '../assets/af765d90b6cbb1f7f82594328f1058f7.png' },
    zoldol: { name: 'Золотая Долина', accent: '255,200,0', radius: '30px', font: 'Arial,sans-serif', logo: '../assets/c631464bff161dbfed48c1e6d5d1c142.png' }
  };
  const state = {
    analyticsOpen: true, analyticsConsent: null,
    dialog: '', guestOpen: false, galleryOpen: false, localeOpen: initialHotelPicker ? 'hotel' : '', catalogLoading: false, serviceId: C.services[0].id,
    initialHotelPickerOpen: initialHotelPicker,
    date: today, slot: '', qty: 1, adults: 0, children: 0, offset: 0, calendarOpen: false, imageIndex: 0,
    returnTo: '', editKey: '', editCount: 1, payOnSite: false, guest: null,
    guestDraft: { surname: '', name: '', phone: '+7', email: '', consent: false }, formError: '',
    themeId: read('uslugi-chain-next-theme', 'nemchinovka'), scope: read('uslugi-chain-next-scope', 'all'),
    language: 'ru', currency: 'RUB', hotelId: rememberedHotelId, hotelDraftId: rememberedHotelId, success: document.body.dataset.page === 'success',
    order: C.cart.lastOrder(), live: ''
  };
  const listeners = new Set();
  const openers = {};
  let pendingFocus = null, focusKey = '', focusTimer;
  const L = window.Legacy = {
    state, themes, today, plusDays, allowed, firstDate,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    set(patch) { Object.assign(state, patch); for (const fn of [...listeners]) fn(); },
    rememberFocus(layer) { openers[layer] = document.activeElement; pendingFocus = null; },
    openService(id, event, line) {
      const service = C.byId[id]; if (!service) return;
      this.rememberFocus('service');
      this.set({ dialog: 'service', returnTo: state.dialog === 'cart' ? 'cart' : '', serviceId: id,
        date: line && line.date || firstDate(service), slot: line && line.time || '', qty: line && line.qty || 1,
        adults: line && line.options && line.options.adults || 0, children: line && line.options && line.options.children || 0,
        editKey: line && line.key || '', editCount: line && line.count || 1, offset: 0, calendarOpen: false, imageIndex: 0 });
    },
    openCart() { this.rememberFocus('cart'); this.set({ dialog: 'cart', returnTo: '' }); },
    close() {
      const layer = state.galleryOpen ? 'gallery' : state.guestOpen ? 'guest' : state.localeOpen ? 'locale' : state.dialog;
      pendingFocus = openers[layer] || (layer === 'locale' && state.localeOpen === 'hotel' ? '.legacy-header__hotel' : null);
      if (state.galleryOpen) this.set({ galleryOpen: false });
      else if (state.guestOpen) this.set({ guestOpen: false });
      else if (state.localeOpen) this.set({ localeOpen: '', initialHotelPickerOpen: false, ...(state.localeOpen === 'hotel' ? { hotelDraftId: state.hotelId } : {}) });
      else this.set({ dialog: state.dialog === 'service' ? state.returnTo : '', returnTo: '' });
    },
    confirmHotel() {
      const hotel = hotels.find(hotel => hotel.id === state.hotelDraftId);
      if (!hotel || state.localeOpen !== 'hotel') return;
      save('uslugi-chain-next-hotel', hotel.id);
      this.set({ hotelId: hotel.id, live: 'Выбран ' + hotel.name });
      this.close();
    },
    gallery(id, index) {
      const service = C.byId[id]; if (!service || !service.images.length) return;
      this.rememberFocus('gallery'); this.set({ galleryOpen: true, galleryServiceId: id, imageIndex: index || 0 });
    },
    galleryStep(step) {
      const images = C.byId[state.galleryServiceId].images;
      this.set({ imageIndex: (state.imageIndex + step + images.length) % images.length });
    },
    setDate(date) { if (allowed(C.byId[state.serviceId], date)) this.set({ date, slot: '', qty: 1, adults: 0, children: 0 }); },
    add() {
      const service = C.byId[state.serviceId];
      const qty = service.tariffs ? state.adults + state.children : state.qty;
      if (!state.slot || qty < 1 || !allowed(service, state.date)) return;
      if (state.editKey) C.cart.setCount(state.editKey, 0);
      for (let n = 0; n < state.editCount; n++) C.cart.add(service.id, state.slot, qty, state.date, service.tariffs ? { adults: state.adults, children: state.children } : null);
      pendingFocus = openers.service;
      this.set({ dialog: state.returnTo, returnTo: '', editKey: '', live: 'Добавлено в корзину: ' + service.name });
    },
    openGuest() { this.rememberFocus('guest'); this.set({ guestOpen: true, formError: '', guestDraft: { ...(state.guest || state.guestDraft) } }); },
    saveGuest(event) {
      event.preventDefault();
      const g = state.guestDraft;
      if (!g.name.trim() || !g.surname.trim() || g.phone.replace(/\D/g,'').length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email) || !g.consent) {
        this.set({ formError: 'Заполните имя, фамилию, телефон и электронную почту. Подтвердите согласие на обработку данных.' }); return;
      }
      pendingFocus = openers.guest;
      this.set({ guest: { ...g }, guestOpen: false, formError: '' });
    },
    checkout() {
      if (!C.cart.count()) return;
      if (!state.guest) { this.openGuest(); return; }
      const order = C.cart.placeOrder();
      this.set({ order, dialog: '' });
      this.navigate('Success');
    },
    navigate(page) {
      const device = document.body.dataset.device;
      const suffix = device === 'desktop' ? 'Desktop' : device === 'tablet' ? 'Tablet' : '';
      const url = new URL(page + suffix + '.html', location.href);
      url.search = location.search;
      location.assign(url.href);
    },
    syncFocus() {
      const key = [state.dialog, state.guestOpen, state.galleryOpen, state.localeOpen].join('|');
      const active = !!(state.dialog || state.guestOpen || state.galleryOpen || state.localeOpen);
      document.body.style.overflow = active ? 'hidden' : '';
      const changed = key !== focusKey;
      if (!changed && !active) return;
      focusKey = key;
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        const dialogs = [...document.querySelectorAll('[data-legacy-dialog]')];
        const top = dialogs[dialogs.length - 1];
        const target = typeof pendingFocus === 'string' ? document.querySelector(pendingFocus) : pendingFocus;
        pendingFocus = null;
        if (top) {
          if (target && top.contains(target) && target.isConnected) target.focus();
          else if (changed || !top.contains(document.activeElement)) top.focus();
        } else if (target && target.isConnected) target.focus();
      }, 0);
    }
  };
  C.cart.subscribe(() => L.set({}));

  function themeStyle() {
    const theme = themes[state.themeId] || themes.nemchinovka;
    if (state.themeId === 'nemchinovka') return '';
    const a = theme.accent, text = state.themeId === 'zoldol' ? '63,78,95' : '255,255,255';
    const tokens = { '--sys-color-primary': a, '--sys-color-primary-gradient': a, '--sys-color-on-primary': text,
      '--sys-color-primary-interaction': a, '--sys-color-primary-interaction-variant': a,
      '--sys-color-on-primary-container': a, '--sys-color-primary-outline': a,
      '--comp-button-primary-enabled-background-color-from': a, '--comp-button-primary-enabled-background-color-to': a,
      '--comp-button-primary-enabled-text-color': text, '--comp-button-primary-hovered-background-color-from': a,
      '--comp-button-primary-hovered-background-color-to': a, '--comp-button-primary-hovered-text-color': text,
      '--comp-button-secondary-enabled-text-color': a };
    if (state.scope === 'all') Object.assign(tokens, { '--panel-border-radius': theme.radius, '--popup-border-radius': theme.radius,
      '--button-border-radius': theme.radius, '--form-border-radius': theme.radius, '--text-font-family': theme.font,
      '--button-font-family': theme.font, '--background-color-opaque': '244,243,239', '--sys-color-surface-bright': '255,255,255' });
    return Object.entries(tokens).map(([key,value]) => key + ':' + value).join(';');
  }

  // All components render from one state and use the same catalog/theme contracts.
  function values() {
    const s = C.byId[state.serviceId], aqua = !!s.tariffs;
    const qty = aqua ? state.adults + state.children : state.qty;
    const en = state.language === 'en';
    const counters = [];
    function counter(id, label, value, min, max, price, modifier) {
      return { id, label, value, price: C.money(price), decreaseDisabled: value <= min, increaseDisabled: value >= max,
        amount: C.money(price * value).replace(/\s*₽$/,''),
        decrease: () => L.set({ [id]: Math.max(min, value - 1) }), increase: () => L.set({ [id]: Math.min(max, value + 1) }),
        change: event => L.set({ [id]: Math.max(min, Math.min(max, Math.floor(Number(event.target.value) || 0))) }), modifier: modifier || '' };
    }
    if (aqua) {
      counters.push(counter('adults', 'Взрослый', state.adults, 0, Math.max(state.adults, 15 - state.children), s.tariffs.adults));
      counters.push(counter('children', 'Ребёнок (5–13 лет)', state.children, 0, Math.max(state.children, 15 - state.adults), s.tariffs.children));
    } else counters.push(counter('qty', s.q.unit === 'hour' ? 'Продлить услугу' : 'Количество гостей', state.qty - (s.q.unit === 'hour' ? 1 : 0), s.q.unit === 'hour' ? 0 : 1, s.q.max - (s.q.unit === 'hour' ? 1 : 0), s.price, s.q.unit === 'hour' ? 'за 1 час' : 'за 1 гостя'));
    // Extension controls display extra hours, while the catalog stores total duration.
    if (!aqua && s.q.unit === 'hour') {
      const c = counters[0];
      c.decrease = () => L.set({ qty: Math.max(1, state.qty - 1) });
      c.increase = () => L.set({ qty: Math.min(s.q.max, state.qty + 1) });
      c.change = event => L.set({ qty: Math.max(1, Math.min(s.q.max, Math.floor(Number(event.target.value) || 0) + 1)) });
    }
    const start = plusDays(firstDate(s), state.offset);
    const datePageSize = window.innerWidth <= 637 ? 6 : 12;
    const days = Array.from({ length: 16 }, (_, n) => {
      const value = plusDays(start, n), date = dateObject(value), selected = value === state.date;
      return { value, label: date.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
        weekday: date.toLocaleDateString('ru-RU', { weekday: 'short', timeZone: 'UTC' }), number: date.getUTCDate(),
        selected: String(selected), className: 'legacy-day' + (selected ? ' is-selected' : ''), disabled: !allowed(s, value), pick: () => L.setDate(value) };
    });
    const calendarMonths = state.calendarOpen ? Array.from({ length: 2 }, (_, index) => {
      const month = dateObject(state.date);
      month.setUTCDate(1);
      month.setUTCMonth(month.getUTCMonth() + index);
      const leading = (month.getUTCDay() + 6) % 7;
      const count = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
      const title = month.toLocaleDateString('ru-RU', { month: 'long', timeZone: 'UTC' }) + ' ' + month.getUTCFullYear();
      const weeks = Array.from({ length: Math.ceil((leading + count) / 7) }, (_, week) => ({
        days: Array.from({ length: 7 }, (_, weekday) => {
          const number = week * 7 + weekday - leading + 1;
          if (number < 1 || number > count) return { blank: true, inMonth: false };
          const value = plusDays(iso(month), number - 1), selected = value === state.date;
          const unavailable = value < today || (s.weekday != null && dateObject(value).getUTCDay() !== s.weekday);
          return { number, value, blank: false, inMonth: true, label: number + ' ' + title,
            selected: String(selected), className: 'legacy-month__date' + (unavailable ? ' is-unavailable' : '') + (selected ? ' is-selected' : '') };
        })
      }));
      return { title, weeks, className: 'legacy-month' + (index ? ' legacy-month--secondary' : '') };
    }) : [];
    const galleryService = C.byId[state.galleryServiceId] || s;
    const theme = themes[state.themeId] || themes.nemchinovka;
    const count = C.cart.count();
    const yesLogo = theme === themes.nemchinovka;
    const selectedHotel = hotels.find(hotel => hotel.id === state.hotelId);
    const namesEn = { 'aqua-zone': 'Aqua zone session', billiards: 'Billiards', 'cooking-class': 'Sunday cooking class for children 6+', 'game-room': 'Games room' };
    const draft = state.guestDraft;
    const noModal = !(state.dialog || state.guestOpen || state.galleryOpen || state.localeOpen);
    const hotelOptions = hotels.map(hotel => ({
      id: hotel.id, city: hotel.city, label: hotel.name, description: hotel.description,
      selected: hotel.id === state.hotelDraftId, checked: String(hotel.id === state.hotelDraftId),
      className: 'legacy-option' + (hotel.id === state.hotelDraftId ? ' is-selected' : ''),
      pick: () => L.set({ hotelDraftId: hotel.id })
    }));
    const formatLine = line => {
      const service = C.byId[line.id];
      const details = [line.date ? dateLabel(line.date) : '', line.time, service.q.unit === 'hour' ? '1 гость' : C.qtyWord('guest', line.qty),
        service.q.unit === 'hour' ? C.qtyWord('hour', line.qty) : service.duration];
      if (line.options) details.push(line.options.adults + ' взр., ' + line.options.children + ' дет.');
      return { name: service.name + (line.count > 1 ? ' × ' + line.count : ''), img: service.img || 'assets/no-photo.svg',
        meta: details.filter(Boolean).join(' · '), price: C.money(C.lineTotal(service, line.qty, line.options) * line.count),
        removeLabel: 'Удалить: ' + service.name, remove: () => C.cart.setCount(line.key, 0), edit: event => L.openService(service.id, event, line) };
    };
    return {
      themeStyle: themeStyle(), backgroundInert: !noModal, close: () => L.close(), overlayClick: event => { if (event.target === event.currentTarget) L.close(); },
      analyticsOpen: state.analyticsOpen,
      acceptAnalytics: () => L.set({analyticsOpen: false, analyticsConsent: true}),
      declineAnalytics: () => L.set({analyticsOpen: false, analyticsConsent: false}),
      serviceOpen: state.dialog === 'service', cartOpen: state.dialog === 'cart', guestOpen: state.guestOpen, galleryOpen: state.galleryOpen,
      localeOpen: !!state.localeOpen, success: state.success, catalogVisible: !state.success && !state.catalogLoading, live: state.live,
      skeletonVisible: state.catalogLoading, skeletonCards, storefrontReady: !state.catalogLoading, storefrontBusy: String(state.catalogLoading),
      nestedInert: state.guestOpen || state.galleryOpen || !!state.localeOpen,
      yesLogo, logoStyle: yesLogo ? '' : 'background-image:url("' + theme.logo + '")', logoAlt: yesLogo ? 'Апарт-отели YES' : theme.name,
      mainTitle: en ? 'Enhance your stay' : 'Дополните проживание',
      hasCart: count > 0, count, cartAria: 'Корзина: ' + count, cartTotal: C.money(C.cart.total()), openCart: () => L.openCart(),
      openLanguage: () => { L.rememberFocus('locale'); L.set({ localeOpen: 'language' }); },
      openCurrency: () => { L.rememberFocus('locale'); L.set({ localeOpen: 'currency' }); },
      openHotel: () => { if (!networkEnabled) return; L.rememberFocus('locale'); L.set({ localeOpen: 'hotel', hotelDraftId: state.hotelId }); },
      hotelText: selectedHotel?.name || 'Отель сети',
      hotelDisplayName: selectedHotel?.name || 'Выберите отель',
      hotelExpanded: String(state.localeOpen === 'hotel'),
      hotelAria: 'Апарт-отели YES: ' + (selectedHotel?.name || 'выбрать отель'),
      languageAria: en ? 'Language' : 'Язык', currencyAria: en ? 'Currency' : 'Валюта', currency: state.currency,
      languageText: en ? 'EN' : '', isRussian: !en,
      cards: C.services.map(service => {
        const n = C.cart.countOf(service.id);
        return { ...service, name: en ? namesEn[service.id] : service.name, hasImage: !!service.img, noImage: !service.img,
          imageClass: 'legacy-card__photo' + (service.img ? '' : ' legacy-card__photo--empty'),
          imageSrc: service.img || 'assets/no-photo.svg', galleryLabel: 'Открыть галерею: ' + service.name,
          dots: service.images.length > 1 ? service.images.slice(0,4).map((_,i) => ({ className: i ? '' : 'is-active' })) : [],
          inCart: n > 0, inCartText: (en ? 'In cart: ' : 'В корзине: ') + n, amount: C.money(service.price).replace(/\s*₽$/,''),
          hasGuests: !!service.guests, addLabel: (en ? 'Add: ' : 'Добавить: ') + service.name,
          open: event => L.openService(service.id,event), gallery: () => L.gallery(service.id,0) };
      }),
      svc: s, hasServicePhoto: !!s.img, hasServiceGuests: !!s.guests, serviceTitle: en ? namesEn[s.id] : s.name,
      serviceImage: s.images[state.imageIndex % s.images.length] || s.img,
      serviceGallery: () => L.gallery(s.id,state.imageIndex),
      thumbnails: s.images.length > 1 ? s.images.slice(1).map((src,i) => ({ src, alt: s.name + ': фото ' + (i + 2), open: () => L.gallery(s.id,i+1) })) : [],
      description: s.desc, days, month: dateObject(start).toLocaleDateString('ru-RU', { month: 'long', timeZone: 'UTC' }),
      datePrevDisabled: state.offset === 0, dateNextDisabled: plusDays(start,datePageSize) > plusDays(today,14),
      datePrev: () => L.set({ offset: Math.max(0,state.offset - datePageSize) }), dateNext: () => L.set({ offset: state.offset + datePageSize }),
      calendarOpen: state.calendarOpen, calendarExpanded: String(state.calendarOpen), dateValue: state.date, dateMin: today, dateMax: plusDays(today,14),
      calendarClosed: !state.calendarOpen, calendarMonths,
      calendarWeekdays: ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((label,index) => ({ label, className: 'legacy-month__weekday' + (index > 4 ? ' is-weekend' : '') })),
      calendarToggleText: state.calendarOpen ? 'Свернуть' : 'Открыть календарь',
      calendarToggleIcon: 'legacy-calendar__chevron legacy-calendar__chevron--' + (state.calendarOpen ? 'up' : 'down'),
      calendarPrevClass: 'legacy-button legacy-button--clear' + (state.date.slice(0,7) === today.slice(0,7) ? ' is-muted' : ''),
      toggleCalendar: () => L.set({ calendarOpen: !state.calendarOpen }), onDate: event => L.setDate(event.target.value),
      slots: s.slots.map(time => ({ time, selected: String(time === state.slot), className: 'legacy-slot' + (time === state.slot ? ' is-selected' : ''), pick: () => L.set({ slot: time }) })),
      hasSlot: !!state.slot, counters, counterTitle: aqua ? 'Количество' : '', hasCounterTitle: aqua,
      serviceSummary: (aqua ? C.qtyWord('guest', Math.max(qty,1)) : '1 гость') + ' · ' + (s.q.unit === 'hour' ? C.qtyWord('hour',state.qty) : s.duration),
      serviceAmount: C.money(state.slot ? C.lineTotal(s,qty,aqua ? { adults: state.adults, children: state.children } : null) : s.price).replace(/\s*₽$/,''),
      showFromPrice: !state.slot, addDisabled: !state.slot || qty < 1, addService: () => L.add(),
      cartLines: C.cart.lines().map(formatLine), cartEmpty: count === 0, countLabel: count + ' ' + C.plural(count,'услуга','услуги','услуг'),
      hasGuest: !!state.guest, noGuest: !state.guest, guestName: state.guest ? state.guest.surname + ' ' + state.guest.name : '',
      guestContact: state.guest ? state.guest.phone + ' · ' + state.guest.email : '', openGuest: () => L.openGuest(),
      payOnSite: state.payOnSite, onPayment: event => L.set({ payOnSite: event.target.checked }), paymentLabel: state.payOnSite ? 'Оплата на месте' : 'Оплата онлайн',
      checkout: () => L.checkout(), surname: draft.surname, firstName: draft.name, phone: draft.phone, email: draft.email, consent: draft.consent,
      onSurname: event => L.set({ guestDraft: { ...state.guestDraft, surname: event.target.value } }),
      onFirstName: event => L.set({ guestDraft: { ...state.guestDraft, name: event.target.value } }),
      onPhone: event => L.set({ guestDraft: { ...state.guestDraft, phone: event.target.value } }),
      onEmail: event => L.set({ guestDraft: { ...state.guestDraft, email: event.target.value } }),
      onConsent: event => L.set({ guestDraft: { ...state.guestDraft, consent: event.target.checked } }),
      saveGuest: event => L.saveGuest(event), formError: state.formError,
      localeTitle: state.localeOpen === 'hotel' ? 'Апарт-отели YES' : state.localeOpen === 'language' ? 'Язык' : 'Валюта',
      hotelPicker: state.localeOpen === 'hotel', localePreview: state.localeOpen === 'language' || state.localeOpen === 'currency',
      hotelPickerBackdropClass: state.localeOpen === 'hotel' && state.initialHotelPickerOpen ? 'legacy-overlay--initial-hotel' : '',
      hotelConfirmDisabled: !hotels.some(hotel => hotel.id === state.hotelDraftId), confirmHotel: () => L.confirmHotel(),
      hotelGroups: [...new Set(hotels.map(hotel => hotel.city))].map((name, index) => ({
        name, headingId: 'yes-hotel-city-' + index, hasDivider: index > 0, hotels: hotelOptions.filter(hotel => hotel.city === name)
      })),
      localeOptions: state.localeOpen === 'hotel' ? hotelOptions : (state.localeOpen === 'language'
        ? window.LegacyLocales.languages.map(language => ({ ...language, selected: language.flag === 'ru' }))
        : window.LegacyLocales.currencies.map(currency => ({ ...currency, selected: currency.code === 'RUB' }))
      ).map(o => ({ ...o, className: 'legacy-option' + (o.selected ? ' is-selected' : ''), checked: String(o.selected) })),
      gallerySrc: galleryService.images[state.imageIndex % galleryService.images.length], galleryAlt: galleryService.name,
      galleryCount: (state.imageIndex + 1) + ' / ' + galleryService.images.length, hasGalleryArrows: galleryService.images.length > 1,
      galleryPrev: () => L.galleryStep(-1), galleryNext: () => L.galleryStep(1),
      themeId: state.themeId, scope: state.scope, themeOptions: Object.keys(themes).map(id => ({ id, name: themes[id].name })),
      onTheme: event => { save('uslugi-chain-next-theme',event.target.value); L.set({ themeId: event.target.value }); },
      onScope: event => { save('uslugi-chain-next-scope',event.target.value); L.set({ scope: event.target.value }); },
      toggleRedesign: window.ChainVersion.toggle,
      networkEnabled, networkAria: String(networkEnabled), toggleNetwork: window.ChainVersion.toggleNetwork,
      orderNo: state.order && state.order.no || '', orderLines: state.order ? state.order.lines.filter(l=>C.byId[l.id]).map(formatLine) : [],
      orderTotal: state.order ? C.money(state.order.total) : '', hasOrder: !!state.order,
      backToCatalog: () => L.navigate('Main'),
      year: new Date().getFullYear()
    };
  }
  function syncHeaderLogo() {
    const row = document.querySelector('.legacy-header__row');
    if (!row) return;
    if (innerWidth > 637) { row.classList.remove('legacy-header__row--hide-logo'); return; }
    const logo = row.querySelector('.legacy-logo'), actions = row.querySelector('.legacy-header__actions');
    if (!logo || !actions) return;
    const number = value => parseFloat(value) || 0;
    const rowStyle = getComputedStyle(row), actionsStyle = getComputedStyle(actions);
    const available = row.clientWidth - number(rowStyle.paddingLeft) - number(rowStyle.paddingRight);
    const controls = [...actions.children].filter(element => getComputedStyle(element).display !== 'none');
    // Measure the full label and ignore flexible spacing, so a hidden logo can return.
    const controlsWidth = controls.reduce((total, element) => {
      const label = element.querySelector('.legacy-header__hotel-label'), style = getComputedStyle(element);
      if (!label) return total + element.getBoundingClientRect().width;
      const heading = element.querySelector('.legacy-header__hotel-heading'), action = element.querySelector('.legacy-header__hotel-chevron');
      const copyWidth = Math.max(label.scrollWidth, heading ? heading.scrollWidth : 0);
      return total + copyWidth + (action ? action.getBoundingClientRect().width + number(style.columnGap) : 0) + number(style.paddingLeft) + number(style.paddingRight) + number(style.borderLeftWidth) + number(style.borderRightWidth);
    }, number(actionsStyle.columnGap) * Math.max(0, controls.length - 1));
    const required = number(getComputedStyle(logo).width) + Math.max(12, number(rowStyle.columnGap)) + controlsWidth;
    row.classList.toggle('legacy-header__row--hide-logo', required > available + .5);
  }

  function syncAnalyticsLayout() {
    const shell = document.querySelector('.legacy-shell');
    const banner = document.querySelector('.legacy-analytics');
    const actions = banner && banner.querySelector('.legacy-analytics__actions');
    if (actions) {
      const buttons = actions.querySelectorAll('button');
      actions.classList.toggle('legacy-analytics__actions--stacked', buttons.length === 2 &&
        Math.abs(buttons[0].getBoundingClientRect().top - buttons[1].getBoundingClientRect().top) > 1);
    }
    if (shell) shell.style.setProperty('--legacy-analytics-height', (banner ? Math.ceil(banner.getBoundingClientRect().height) : 0) + 'px');
  }

  window.LegacyComponent = class extends window.DC.DCLogic {
    componentDidMount() { this.unsubscribe = L.subscribe(() => this.setState({ tick: (this.state.tick || 0) + 1 })); }
    componentWillUnmount() { if (this.unsubscribe) this.unsubscribe(); }
    renderVals() { return values(); }
  };
  window.LegacyRoot = class extends window.LegacyComponent {
    componentDidMount() {
      super.componentDidMount();
      this.onKey = event => {
        const dialogs = [...document.querySelectorAll('[data-legacy-dialog]')], top = dialogs[dialogs.length-1];
        if (!top) return;
        if (event.key === 'Escape') { event.preventDefault(); L.close(); return; }
        if (state.galleryOpen && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) { event.preventDefault(); L.galleryStep(event.key === 'ArrowRight' ? 1 : -1); }
        if (event.key === 'Tab') {
          const items = [...top.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(e => e.getClientRects().length && !e.closest('[inert]'));
          const first = items[0], last = items[items.length-1];
          if (!first) { event.preventDefault(); top.focus(); return; }
          if (event.shiftKey && (document.activeElement === first || document.activeElement === top)) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && (document.activeElement === last || document.activeElement === top)) { event.preventDefault(); first.focus(); }
        }
      };
      document.addEventListener('keydown',this.onKey);
      window.addEventListener('resize',syncHeaderLogo);
      window.addEventListener('resize',syncAnalyticsLayout);
      this.onPageShow = event => { if (event.persisted) L.set({analyticsOpen: true, analyticsConsent: null}); };
      window.addEventListener('pageshow',this.onPageShow);
      if (window.ResizeObserver) {
        this.analyticsObserver = new ResizeObserver(syncAnalyticsLayout);
        const banner = document.querySelector('.legacy-analytics');
        if (banner) this.analyticsObserver.observe(banner);
      }
      if (document.fonts) document.fonts.ready.then(() => { syncHeaderLogo(); syncAnalyticsLayout(); });
      const page = document.body.dataset.page;
      if (page === 'service') L.openService(new URLSearchParams(location.search).get('s') || C.services[0].id);
      else if (page === 'cart') L.openCart();
      L.syncFocus();
      syncHeaderLogo();
      syncAnalyticsLayout();
    }
    componentDidUpdate() {
      L.syncFocus(); syncHeaderLogo(); syncAnalyticsLayout();
      if (this.analyticsObserver) {
        this.analyticsObserver.disconnect();
        const banner = document.querySelector('.legacy-analytics');
        if (banner) this.analyticsObserver.observe(banner);
      }
    }
    componentWillUnmount() {
      super.componentWillUnmount(); document.removeEventListener('keydown',this.onKey);
      window.removeEventListener('resize',syncHeaderLogo); window.removeEventListener('resize',syncAnalyticsLayout);
      window.removeEventListener('pageshow',this.onPageShow);
      if (this.analyticsObserver) this.analyticsObserver.disconnect();
      document.body.style.overflow = '';
    }
  };
})();
