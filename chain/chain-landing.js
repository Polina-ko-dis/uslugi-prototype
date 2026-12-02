/* Redesign: chain landing and the four bookable hotel storefronts. */
(function () {
  'use strict';
  var P = window.P;
  var network = window.ChainVersion.networkEnabled !== false;
  var rawHotel = P.qs.get('hotel');
  var hotel = network && /^[1-4]$/.test(rawHotel || '') ? Number(rawHotel) : null;
  var suffix = /(?:Main|Service|Cart|Success)(Desktop|Tablet)?\.html$/.exec(location.pathname || new URL(location.href).pathname);
  suffix = suffix ? suffix[1] || '' : '';
  P.chainHotel = hotel;

  P.chainHref = function (href, id) {
    var url = new URL(href, location.href);
    url.searchParams.delete('hotel');
    if (network && id) url.searchParams.set('hotel', id);
    ['ab', 'pop'].forEach(function (key) {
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
    var render = Cls.prototype.renderVals;
    Cls.prototype.renderVals = function () {
      var values = render.call(this);
      if (!network) {
        values.hotelPage = false;
        values.networkCollectionsOn = false;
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
      values.networkCollections = [1, 2, 3, 4].map(function (id) {
        var href = P.chainHref('Main' + S + '.html', id);
        return {
          id: id, title: 'Услуги отеля ' + id, titleId: 'chain-hotel-' + id,
          href: href, linkLabel: 'Смотреть все услуги отеля ' + id,
          items: values.popItems.map(function (card) {
            return {
              name: card.name, img: card.img, guests: card.guests, duration: card.duration,
              hasPrice: card.hasPrice, noPrice: card.noPrice, priceLabel: card.priceLabel,
              inCart: false, href: href
            };
          })
        };
      });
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
