/* Redesign: chain landing and the four bookable hotel storefronts. */
(function () {
  'use strict';
  var P = window.P;
  var network = window.ChainVersion.networkEnabled !== false;
  var rawHotel = P.qs.get('hotel');
  var hotel = network && /^[1-4]$/.test(rawHotel || '') ? Number(rawHotel) : null;
  var cities = [
    {id: 'kazan', label: 'Казань'},
    {id: 'moscow', label: 'Москва'},
    {id: 'saint-petersburg', label: 'Санкт-Петербург'},
    {id: 'nizhny-novgorod', label: 'Нижний Новгород'},
    {id: 'yekaterinburg', label: 'Екатеринбург'},
    {id: 'novosibirsk', label: 'Новосибирск'},
    {id: 'sochi', label: 'Сочи'},
    {id: 'kaliningrad', label: 'Калининград'},
    {id: 'vladivostok', label: 'Владивосток'},
    {id: 'krasnoyarsk', label: 'Красноярск'}
  ];
  // Sample addresses for the four demonstration hotels.
  var hotels = [
    {id: 1, city: 'saint-petersburg', address: 'Санкт-Петербург, ул. Марата, 15'},
    {id: 2, city: 'saint-petersburg', address: 'Санкт-Петербург, ул. Хошимина, 16'},
    {id: 3, city: 'moscow', address: 'Москва, ул. Митинская, 16'},
    {id: 4, city: 'kazan', address: 'Казань, ул. Баумана, 12'}
  ];
  var suffix = /(?:Main|Service|Cart|Success)(Desktop|Tablet)?\.html$/.exec(location.pathname || new URL(location.href).pathname);
  suffix = suffix ? suffix[1] || '' : '';
  P.chainHotel = hotel;

  P.chainHref = function (href, id) {
    var url = new URL(href, location.href);
    url.searchParams.delete('hotel');
    if (network && id) url.searchParams.set('hotel', id);
    ['ab', 'pop', 'city'].forEach(function (key) {
      if (!url.searchParams.has(key) && P.qs.has(key)) url.searchParams.set(key, P.qs.get(key));
    });
    return url.pathname.slice(url.pathname.lastIndexOf('/') + 1) + url.search + url.hash;
  };

  var home = P.home, fromQS = P.fromQS, go = P.go;
  P.home = function (S) { return P.chainHref(home(S), hotel); };
  P.fromQS = function (from, category) { return fromQS(from, category) + (hotel ? '&hotel=' + hotel : ''); };
  P.go = function (href) { go(P.chainHref(href, hotel)); };
  if (hotel) document.documentElement.classList.add('chain-hotel-page');
  if (!network) document.documentElement.classList.add('chain-single-hotel');

  var mix = P.mix;
  P.mix = function (Cls) {
    mix(Cls);
    var render = Cls.prototype.renderVals;
    Cls.prototype.renderVals = function () {
      var values = render.call(this);
      ['cartHref', 'backHref', 'homeHref', 'paySrc'].forEach(function (key) {
        if (values[key]) values[key] = P.chainHref(values[key], hotel);
      });
      values.chainHomeHref = P.home(suffix);
      return values;
    };
    return Cls;
  };

  P.chainMain = function (Cls, S) {
    var flyToCart = Cls.prototype.flyToCart;
    Cls.prototype.flyToCart = function () {
      if (hotel && this.photoOn()) this.setState({chainHeaderCollapsed: true});
      return flyToCart.apply(this, arguments);
    };
    var mount = Cls.prototype.componentDidMount;
    var update = Cls.prototype.componentDidUpdate;
    var requestedService = P.qs.get('service');
    var targetService = requestedService || P.qs.get('focus');
    var validTarget = hotel && Object.prototype.hasOwnProperty.call(window.CAT.byId, targetService);

    function revealService(page, id, focus) {
      var root = page.rootEl;
      var card = root && root.querySelector('[data-chain-service="' + id + '"]');
      var scroll = root && root.querySelector('[data-main-scroll]');
      if (!card || !scroll) return false;
      var header = root.querySelector('header');
      var bounds = scroll.getBoundingClientRect();
      var rect = card.getBoundingClientRect();
      var inset = header ? Math.max(0, header.getBoundingClientRect().bottom - bounds.top) + 16 : 16;
      var offset = inset + Math.max(0, (scroll.clientHeight - inset - rect.height) / 2);
      scroll.scrollTo({top: Math.max(0, scroll.scrollTop + rect.top - bounds.top - offset), behavior: 'instant'});
      if (focus) {
        var link = card.querySelector('a');
        if (link) link.focus({preventScroll: true});
      }
      return true;
    }

    Cls.prototype.componentDidMount = function () {
      if (mount) mount.call(this);
      if (!validTarget || this.errPage()) return;
      this.__chainReveal = targetService;
      this.__chainEntryService = requestedService;
      this.setState({tab: null, sub: 'all', query: '', screen: 'main', scrolled: true});
      if (requestedService) this.openModal(requestedService);
    };
    Cls.prototype.componentDidUpdate = function (props, prevState) {
      if (update) update.call(this, props, prevState);
      if (!hotel) return;
      var restoreFocus = false;
      if (this.__chainEntryService && prevState.modal && !this.state.modal) {
        var id = this.__chainEntryService;
        this.__chainEntryService = null;
        var url = new URL(location.href);
        url.searchParams.delete('service');
        url.searchParams.set('focus', id);
        history.replaceState(null, '', url.href);
        P.qs.delete('service');
        P.qs.set('focus', id);
        this.__chainReveal = id;
        restoreFocus = true;
      }
      if (this.__chainReveal && revealService(this, this.__chainReveal, restoreFocus || !this.state.modal)) {
        this.__chainReveal = null;
      }
      if (prevState.modal && !this.state.modal) {
        var opener = this.__chainModalOpener;
        if (!restoreFocus && opener && opener.isConnected) opener.focus({preventScroll: true});
        this.__chainModalOpener = null;
      }
      if (this.state.modal && this.state.modal !== prevState.modal && this.rootEl) {
        this.__chainModalOpener = document.activeElement;
        var close = this.rootEl.querySelector('[role="dialog"] button[aria-label="Закрыть"]');
        if (close) close.focus({preventScroll: true});
      }
    };
    var render = Cls.prototype.renderVals;
    Cls.prototype.renderVals = function () {
      var values = render.call(this);
      values.compactHeaderClass = !values.hasPhoto && !this.errPage() ? "chain-header--compact" : "";
      if (!network) {
        values.hotelPage = false;
        values.networkCollectionsOn = false;
        values.networkCityHeroOn = values.networkCityBelowOn = false;
        values.chainPageClass = 'chain-single-hotel';
        values.compactTitleOn = !values.hasPhoto && !this.errPage();
        values.titleStyle += '; white-space: normal; right: 24px; visibility: ' + (values.photoOn ? 'visible' : 'hidden');
        document.title = values.hotelTitle;
        return values;
      }
      values.hotelPage = !!hotel;
      values.networkHref = P.chainHref('Main' + S + '.html', null);
      values.hotelTitle = hotel ? 'Услуги отеля ' + hotel : 'Услуги сети отелей';
      values.chainPageClass = hotel ? 'chain-hotel-page' : 'chain-landing-page';
      values.compactTitleOn = !values.hasPhoto && !this.errPage();
      values.titleStyle += '; white-space: normal; right: 24px; visibility: ' + (values.photoOn ? 'visible' : 'hidden');
      values.networkCollectionsOn = !hotel && !this.errPage();
      if (values.networkCollectionsOn) {
        values.hotelPhoto = 'assets/chain-hotel-light.png';
        values.hotelPhotoPos = '50% 50%';
      }
      values.networkCityHeroOn = values.networkCollectionsOn && values.photoOn;
      values.networkCityBelowOn = values.networkCollectionsOn && !values.photoOn;
      if (values.networkCityHeroOn) values.titleStyle += '; bottom: 16px; gap: 0';
      var city = cities.some(function (item) { return item.id === P.qs.get('city'); }) ? P.qs.get('city') : null;
      var page = this;
      values.networkCityTabs = [{id: null, label: 'Все'}].concat(cities).map(function (item) {
        var selected = city === item.id;
        var onPhoto = values.networkCityHeroOn;
        var glass = !selected && onPhoto;
        return {
          label: item.label, pressed: selected ? 'true' : 'false',
          style: values.chipStyles.base + '; height: 44px; box-shadow: var(--chain-city-shadow, none); text-shadow: none; --chain-city-bg: ' + (selected ? (onPhoto ? '#FFFFFF' : values.accent) : glass ? 'rgba(255,255,255,0.6)' : page.chipBg()) + '; '
            + (selected
              ? 'padding: 0 22px; border: 0; outline: none; color: ' + (onPhoto ? 'var(--tx)' : values.accentText)
              : 'padding: 0 21px; border: 1px solid ' + (glass ? 'rgba(255,255,255,0.75)' : values.secLine) + '; color: var(--tx)')
            + '; background: var(--chain-city-photo-hover, var(--chain-city-bg)); transition: background .2s, border-color .2s, color .2s, box-shadow .2s ease'
            + (glass ? '; -webkit-backdrop-filter: blur(18px) saturate(160%); backdrop-filter: blur(18px) saturate(160%)' : ''),
          pick: function (event) {
            page.chipReveal(event);
            var next = selected ? null : item.id;
            var url = new URL(location.href);
            if (next) {
              P.qs.set('city', next);
              url.searchParams.set('city', next);
            } else {
              P.qs.delete('city');
              url.searchParams.delete('city');
            }
            history.replaceState(null, '', url.href);
            page.setState({chainCity: next});
          }
        };
      });
      values.networkCityPhotoTabs = values.networkCityTabs.slice(1);
      values.networkCollections = hotels.filter(function (item) { return !city || item.city === city; }).map(function (item) {
        var id = item.id;
        var href = P.chainHref('Main' + S + '.html', id);
        return {
          id: id, title: 'Услуги отеля ' + id, titleId: 'chain-hotel-' + id,
          city: cities.find(function (city) { return city.id === item.city; }).label,
          address: item.address,
          href: href, linkLabel: 'Смотреть все услуги отеля ' + id,
          items: values.popItems.map(function (card) {
            var serviceHref = new URL(href, location.href);
            serviceHref.searchParams.set('service', card.id);
            return {
              id: card.id,
              name: card.name, img: card.img, guests: card.guests, duration: card.duration,
              hasPrice: card.hasPrice, noPrice: card.noPrice, priceLabel: card.priceLabel,
              inCart: false, href: serviceHref.pathname.slice(serviceHref.pathname.lastIndexOf('/') + 1) + serviceHref.search
            };
          })
        };
      });
      values.networkCityEmpty = values.networkCollectionsOn && values.networkCollections.length === 0;
      if (!hotel) {
        values.mainOn = values.popTopOn = values.popScreenOn = false;
        values.modalOn = values.hasCart = values.toastOn = false;
        values.hotelName = 'Выбрать отель';
        values.hotelOptions = values.hotelOptions.map(function (option, index) {
          return Object.assign({}, option, {
            selected: false, checked: 'false',
            pick: function () { location.href = P.chainHref('Main' + S + '.html', index + 1); }
          });
        });
      } else {
        ['items', 'popItems'].forEach(function (key) {
          values[key].forEach(function (card) { card.href = P.chainHref(card.href, hotel); });
        });
      }
      document.title = values.hotelTitle;
      return values;
    };
    return Cls;
  };
})();
