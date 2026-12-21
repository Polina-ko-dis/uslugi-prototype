/* Dedicated menu, sharing the hotel header, dish controls and hotel cart. */
(function () {
  'use strict';
  var P = window.P;
  var isMenu = /\/RoomService\.html$/.test(new URL(location.href).pathname);
  var categories = [
    {id: 'drinks', label: 'Напитки'}, {id: 'salads', label: 'Салаты'},
    {id: 'soups', label: 'Супы'}, {id: 'hot', label: 'Горячее'},
    {id: 'desserts', label: 'Десерты'}
  ];

  P.roomServiceActiveSection = function (sections, threshold, atBottom) {
    if (!sections.length) return null;
    if (atBottom) return sections[sections.length - 1].id;
    var active = sections[0].id;
    sections.forEach(function (section) { if (section.top <= threshold) active = section.id; });
    return active;
  };

  function syncMenu(page) {
    var root = page.rootEl;
    var scroll = root && root.querySelector('[data-main-scroll]');
    var nav = root && root.querySelector('[data-menu-nav]');
    if (!scroll || !nav) return;
    scroll.setAttribute('data-menu-scrolled', scroll.scrollTop > 0 ? 'true' : 'false');
    var sections = Array.from(root.querySelectorAll('[data-menu-section]')).map(function (el) {
      return {id: el.getAttribute('data-menu-section'), top: el.getBoundingClientRect().top};
    });
    var threshold = nav.getBoundingClientRect().bottom + 25;
    var atBottom = scroll.scrollHeight > scroll.clientHeight && scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop < 3;
    if (page.__menuTarget) {
      var target = sections.find(function (section) { return section.id === page.__menuTarget; });
      if (!target || Math.abs(target.top - threshold) < 4 || (atBottom && target.id === sections[sections.length - 1].id)) page.__menuTarget = null;
    }
    var active = page.__menuTarget || P.roomServiceActiveSection(sections, threshold, atBottom);
    root.querySelectorAll('[data-menu-link]').forEach(function (link) {
      var selected = link.getAttribute('data-menu-link') === active;
      link.setAttribute('aria-current', selected ? 'location' : 'false');
      if (selected && page.__menuActive !== active) {
        var rect = link.getBoundingClientRect(), bounds = nav.getBoundingClientRect();
        if (rect.left < bounds.left || rect.right > bounds.right) nav.scrollTo({left: nav.scrollLeft + rect.left - bounds.left - 16, behavior: 'instant'});
      }
    });
    page.__menuActive = active;
  }

  function updateMenuLayout(page) {
    var root = page.rootEl;
    var scroll = root && root.querySelector('[data-main-scroll]');
    var menu = root && root.querySelector('[data-menu-body]');
    var nav = root && root.querySelector('[data-menu-nav]');
    if (!scroll || !menu || !nav) return;
    menu.style.setProperty('--menu-viewport', scroll.clientHeight + 'px');
    menu.style.setProperty('--menu-nav-height', nav.offsetHeight + 'px');
    syncMenu(page);
  }

  var chainMain = P.chainMain;
  P.chainMain = function (Cls, suffix) {
    chainMain(Cls, suffix);
    if (isMenu) Cls.prototype.hotelPhotoCollapsed = function () { return true; };
    var render = Cls.prototype.renderVals;
    Cls.prototype.renderVals = function () {
      var values = render.call(this);
      values.roomServiceMenuHref = P.chainHref('RoomService.html', P.chainHotel);
      values.hotelBackLabel = 'К услугам сети';
      if (!isMenu) return values;
      var page = this;
      values.menuChipBg = page.chipBg();
      var restaurant = P.roomServiceRestaurants.find(function (item) { return item.id === P.qs.get('restaurant'); });
      var dishes = P.roomServiceValues(page, true, '1', true, restaurant && restaurant.id).roomServiceDishes;
      if (restaurant) {
        var cartHref = new URL(values.cartHref, location.href);
        cartHref.searchParams.set('cartGroup', restaurant.cartGroupId);
        values.cartHref = cartHref.pathname.slice(cartHref.pathname.lastIndexOf('/') + 1) + cartHref.search + cartHref.hash;
      }
      values.roomServiceMenuOn = true;
      values.hotelPage = true;
      values.compactTitleOn = true;
      values.hotelTitle = restaurant ? restaurant.orderTitle : 'Заказ еды в номер';
      values.menuRestaurantOn = !!restaurant;
      values.menuRestaurantInfo = restaurant ? P.roomServiceRestaurantInfo(restaurant) : '';
      values.hotelBackLabel = 'Назад к услугам отеля';
      values.networkHref = P.home(suffix) + '#room-service-title';
      values.mainOn = values.roomServiceOn = values.popTopOn = values.popInOn = values.popScreenOn = false;
      values.networkCollectionsOn = values.networkCityHeroOn = values.networkCityBelowOn = values.networkCityEmpty = false;
      values.chainPageClass += ' chain-hotel-page room-service-menu-page';
      values.menuTabs = categories.map(function (category) {
        return {
          id: category.id, label: category.label, href: '#menu-' + category.id,
          pick: function (event) {
            if (event) event.preventDefault();
            var scroll = page.rootEl.querySelector('[data-main-scroll]');
            var nav = page.rootEl.querySelector('[data-menu-nav]');
            var target = page.rootEl.querySelector('[data-menu-section="' + category.id + '"]');
            page.__menuTarget = category.id;
            clearTimeout(page.__menuScrollTimer);
            page.__menuScrollTimer = setTimeout(function () { page.__menuTarget = null; syncMenu(page); }, 1400);
            var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            scroll.scrollTo({top: scroll.scrollTop + target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - nav.offsetHeight - 24, behavior: reduced ? 'instant' : 'smooth'});
            syncMenu(page);
          }
        };
      });
      values.menuSections = categories.map(function (category) {
        return {id: category.id, headingId: 'menu-' + category.id, label: category.label,
          dishes: dishes.filter(function (dish) { return window.CAT.byId[dish.id].menuSection === category.id; })};
      });
      var onScroll = values.onScroll;
      values.onScroll = function (event) { if (onScroll) onScroll(event); syncMenu(page); };
      values.cancelMenuScroll = function (event) {
        if (event && event.type === 'keydown' && event.target.closest('[data-menu-nav]')) return;
        page.__menuTarget = null;
        clearTimeout(page.__menuScrollTimer);
      };
      values.onMenuKey = function (event) {
        var links = Array.from(event.currentTarget.querySelectorAll('[data-menu-link]'));
        var index = links.indexOf(event.target), next;
        if (index < 0) return;
        if (event.key === 'ArrowRight') next = (index + 1) % links.length;
        if (event.key === 'ArrowLeft') next = (index + links.length - 1) % links.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = links.length - 1;
        if (next !== undefined) { event.preventDefault(); links[next].focus({preventScroll: true}); links[next].click(); }
      };
      document.title = values.hotelTitle;
      return values;
    };
    if (isMenu) {
      var mount = Cls.prototype.componentDidMount, update = Cls.prototype.componentDidUpdate;
      Cls.prototype.componentDidMount = function () {
        if (mount) mount.apply(this, arguments);
        var page = this;
        updateMenuLayout(page);
        if (typeof ResizeObserver !== 'undefined') {
          page.__menuResizeObserver = new ResizeObserver(function () { updateMenuLayout(page); });
          page.__menuResizeObserver.observe(page.rootEl.querySelector('[data-main-scroll]'));
        }
      };
      Cls.prototype.componentDidUpdate = function () {
        if (update) update.apply(this, arguments);
        updateMenuLayout(this);
      };
    }
    return Cls;
  };
})();
