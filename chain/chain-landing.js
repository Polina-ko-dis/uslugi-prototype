/* Redesign: chain landing and the four bookable hotel storefronts. */
(function () {
  'use strict';
  var P = window.P;
  var network = window.ChainVersion.networkEnabled !== false;
  var rawHotel = P.qs.get('hotel');
  var hotel = network && /^[1-4]$/.test(rawHotel || '') ? Number(rawHotel) : null;
  var roomServiceModeKey = 'uslugi-chain-room-service-mode';
  var popularCollectionKey = 'uslugi-chain-popular-collection';
  var roomServiceMealIds = ['room-breakfast', 'kids-menu'];
  var restaurants = window.CAT.restaurants;

  P.roomServiceRestaurants = restaurants;
  P.roomServiceRestaurantInfo = function (restaurant) {
    return restaurant.name + ' · ' + restaurant.hours + ' · Доставка 20–30 мин · Заказ от 300 ₽';
  };

  function collapseHotelPhoto(page) {
    if ((!network || hotel) && page.photoOn() && !page.state.chainHeaderCollapsed) page.setState({chainHeaderCollapsed: true});
  }

  function revealRoomServiceCard(event) {
    var card = event.currentTarget;
    if (!card.matches(':focus-visible')) return;
    card = card.closest('.room-service-dish') || card;
    var row = card.closest('.room-service__cards, .room-service__dishes');
    if (!row) return;
    var bounds = row.getBoundingClientRect(), rect = card.getBoundingClientRect();
    if (rect.left < bounds.left || rect.right > bounds.right) {
      row.scrollTo({left: row.scrollLeft + rect.left - bounds.left, behavior: 'instant'});
    }
  }

  function openCoffee(page, dish, event) {
    if (event) { event.preventDefault(); if (event.stopPropagation) event.stopPropagation(); }
    page.__coffeeOpener = event && event.currentTarget;
    var initial = (page.state.coffeeSaved || {})[dish.id] || {type: 'espresso', milk: 'regular'};
    page.setState({coffeeDish: dish.id, coffeeChoice: initial.type, coffeeMilk: initial.milk, coffeeError: '', toast: null});
  }

  function coffeeValues(page) {
    var dish = window.CAT.byId[page.state.coffeeDish];
    if (!dish || !dish.coffeeOptions) return {coffeeOn: false, coffee: {}};
    var selected = dish.coffeeOptions.find(function (option) { return option.id === page.state.coffeeChoice; });
    var milkOn = !!(selected && selected.hasMilk);
    var selectedMilk = milkOn && dish.coffeeMilkOptions.find(function (milk) { return milk.id === page.state.coffeeMilk; });
    function dismiss() {
      if (page.__coffeeDialog && page.__coffeeDialog.open) page.__coffeeDialog.close();
      page.setState({coffeeDish: null, coffeeError: ''});
    }
    function close(event) {
      if (event) event.preventDefault();
      dismiss();
    }
    function fail(message) {
      page.setState({coffeeError: message});
    }
    function add() {
      if (page.state.coffeeDish !== dish.id) return;
      var option = dish.coffeeOptions.find(function (entry) { return entry.id === page.state.coffeeChoice; });
      if (!option) {fail('Выберите тип кофе.'); return;}
      var milk = option.hasMilk && dish.coffeeMilkOptions.find(function (entry) { return entry.id === page.state.coffeeMilk; });
      if (option.hasMilk && !milk) {fail('Выберите молоко.'); return;}
      var id = dish.id + ':' + option.id;
      if (milk && milk.id !== 'regular') id += ':' + milk.id;
      var cart = window.CAT.cart;
      if (cart.countOf(id) >= 9) {fail('В корзине уже 9 порций этого кофе. Измените количество в корзине или выберите другой тип.'); return;}
      var count = cart.countOf(id), cartWasEmpty = cart.count() === 0;
      var picture = page.__coffeeDialog && page.__coffeeDialog.querySelector('[data-coffee-photo]');
      cart.add(id, '', 1, {requirePersistence: true});
      if (cart.countOf(id) !== count + 1) {fail('Не удалось добавить кофе. Попробуйте ещё раз.'); return;}
      var saved = Object.assign({}, page.state.coffeeSaved);
      saved[dish.id] = {type: option.id, milk: milk ? milk.id : 'regular'};
      page.setState({coffeeSaved: saved});
      P.setCartGroup(page, window.CAT.orderGroupOf(id));
      collapseHotelPhoto(page);
      if (count === 0) page.flyToCart(picture, id, dish.img, {cartAdded: true, cartWasEmpty: cartWasEmpty});
      dismiss();
    }
    function backdrop(action) {
      return function (event) {
        if (event.target !== event.currentTarget) return;
        var rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) action(event);
      };
    }
    return {coffeeOn: true, coffee: {
      photo: dish.img, photoAlt: dish.photoAlt, description: dish.desc,
      selectedName: selected ? selected.name : 'Выберите тип кофе',
      milkOn: milkOn, selectedMilkName: selectedMilk ? selectedMilk.name : '',
      priceLabel: window.CAT.money(dish.price + (selected ? selected.extra : 0)), error: page.state.coffeeError || '',
      options: dish.coffeeOptions.map(function (option) {
        return Object.assign({}, option, {
          checked: page.state.coffeeChoice === option.id,
          extraLabel: '+' + option.extra, inputId: 'coffee-' + option.id,
          pick: function () {page.setState({coffeeChoice: option.id, coffeeMilk: option.hasMilk ? page.state.coffeeMilk || 'regular' : 'regular', coffeeError: ''});}
        });
      }),
      milkOptions: milkOn ? dish.coffeeMilkOptions.map(function (milk) {
        return Object.assign({}, milk, {
          checked: page.state.coffeeMilk === milk.id, inputId: 'coffee-milk-' + milk.id,
          pick: function () {page.setState({coffeeMilk: milk.id, coffeeError: ''});}
        });
      }) : [],
      setDialog: function (element) {
        page.__coffeeDialog = element;
        if (element && !element.open) element.showModal();
      },
      close: close, add: add,
      onKey: function (event) {
        if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); close();}
      },
      backdrop: backdrop(close)
    }};
  }

  function openRoomDish(page, dish, event) {
    if (event) {event.preventDefault(); if (event.stopPropagation) event.stopPropagation();}
    var opener = event && event.currentTarget;
    page.__roomDishOpener = opener && opener.matches && opener.matches('article') ? opener.querySelector('.room-service-dish__link') : opener;
    page.setState({roomDishId: dish.id, roomDishError: '', toast: null});
  }

  function roomDishValues(page) {
    var dish = window.CAT.byId[page.state.roomDishId];
    if (!dish || !dish.roomService || dish.coffeeOptions) return {roomDishOn: false, roomDish: {}};
    function close(event) {
      if (event) event.preventDefault();
      if (page.__roomDishDialog && page.__roomDishDialog.open) page.__roomDishDialog.close();
      page.setState({roomDishId: null, roomDishError: ''});
    }
    function add() {
      if (page.state.roomDishId !== dish.id) return;
      var cart = window.CAT.cart;
      var count = cart.countOf(dish.id), cartWasEmpty = cart.count() === 0;
      if (count >= 9) {page.setState({roomDishError: 'В корзине уже 9 порций этого блюда. Измените количество в корзине.'}); return;}
      var picture = page.__roomDishDialog && page.__roomDishDialog.querySelector('[data-room-dish-photo]');
      cart.add(dish.id, '', 1, {requirePersistence: true});
      if (cart.countOf(dish.id) !== count + 1) {page.setState({roomDishError: 'Не удалось добавить блюдо. Попробуйте ещё раз.'}); return;}
      P.setCartGroup(page, window.CAT.orderGroupOf(dish.id));
      collapseHotelPhoto(page);
      if (count === 0) page.flyToCart(picture, dish.id, dish.img, {cartAdded: true, cartWasEmpty: cartWasEmpty});
      close();
    }
    return {roomDishOn: true, roomDish: {
      name: dish.name, photo: dish.img, photoAlt: dish.photoAlt, description: dish.desc,
      kcal: dish.kcal, protein: dish.protein, fat: dish.fat, carbs: dish.carbs,
      priceLabel: window.CAT.money(dish.price), error: page.state.roomDishError || '',
      setDialog: function (element) {
        page.__roomDishDialog = element;
        if (element && !element.open) element.showModal();
      },
      close: close, add: add,
      onKey: function (event) {
        if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); close();}
      },
      backdrop: function (event) {
        if (event.target !== event.currentTarget) return;
        var rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close(event);
      }
    }};
  }

  function roomServiceValues(page, visible, mode, fullMenu, restaurantId) {
    var single = visible && mode === '1';
    var lobby = restaurants[0];
    var dishes = window.CAT.restaurantMenus[restaurantId || lobby.id] || window.CAT.roomServiceDishes;
    return {
      roomServiceOn: visible,
      roomServiceSingleOn: single,
      roomServiceRestaurantsOn: visible && !single,
      roomServiceHeadingClass: 'room-service__heading' + (single ? ' room-service__heading--single' : ''),
      roomServiceSubtitle: single ? P.roomServiceRestaurantInfo(lobby) : '',
      roomServiceAll: function () { page.setState({roomServiceStatus: lobby.name + ': меню скоро появится.'}); },
      roomServiceDishes: single ? dishes.filter(function (dish) { return fullMenu || !dish.menuOnly; }).map(function (dish) {
        var cart = window.CAT.cart;
        var quantity = cart.lines().reduce(function (sum, line) {
          return sum + (line.id === dish.id || window.CAT.byId[line.id].parentDishId === dish.id ? line.count : 0);
        }, 0);
        function changeQuantity(delta, event) {
          if (event) { event.preventDefault(); event.stopPropagation(); }
          var current = cart.countOf(dish.id);
          if ((delta > 0 && current >= 9) || (delta < 0 && current === 0)) return;
          if (event && event.detail === 0 && (current === 0 || current === 1 && delta < 0 || current === 8 && delta > 0)) {
            page.__roomServiceFocus = {id: dish.id, action: delta < 0 ? 'add' : current === 8 ? 'dec' : 'inc'};
          }
          if (delta > 0) {
            collapseHotelPhoto(page);
            var first = current === 0;
            var cartWasEmpty = cart.count() === 0;
            var card = first && event && event.currentTarget && event.currentTarget.closest ? event.currentTarget.closest('article') : null;
            var picture = card ? card.querySelector('img') : null;
            cart.add(dish.id, '', 1);
            P.setCartGroup(page, window.CAT.orderGroupOf(dish.id));
            if (first) page.flyToCart(picture, dish.id, dish.img, {cartAdded: true, cartWasEmpty: cartWasEmpty});
          }
          else {
            var line = cart.lines().find(function (entry) { return entry.id === dish.id; });
            if (line) cart.setCount(line.key, line.count - 1);
          }
        }
        return {
          id: dish.id, name: dish.coffeeOptions ? 'Кофе' : dish.name, price: dish.price, priceLabel: window.CAT.money(dish.price),
          configurable: !!dish.coffeeOptions, detailRole: 'button', detailTabIndex: 0,
          openCard: function (event) {
            if (event && event.target && event.target.closest('button,a')) return;
            if (dish.coffeeOptions) openCoffee(page, dish, event);
            else openRoomDish(page, dish, event);
          },
          onDetailKey: function (event) {
            if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
              if (dish.coffeeOptions) openCoffee(page, dish, event);
              else openRoomDish(page, dish, event);
            }
          },
          photo: dish.img, photoAlt: dish.photoAlt,
          quantity: quantity, inCart: quantity > 0, notInCart: quantity === 0, atLimit: quantity >= 9,
          showAdd: !!dish.coffeeOptions || quantity === 0, showStepper: !dish.coffeeOptions && quantity > 0,
          totalLabel: window.CAT.money(dish.price * quantity),
          quantityLabel: dish.name + ': в корзине ' + quantity + ' шт.',
          addLabel: dish.coffeeOptions ? 'Настроить кофе' : 'Добавить в корзину: ' + dish.name,
          add: function (event) { if (dish.coffeeOptions) openCoffee(page, dish, event); else changeQuantity(1, event); },
          incLabel: 'Добавить ещё: ' + dish.name,
          decLabel: 'Убрать одну порцию: ' + dish.name,
          inc: function (event) { changeQuantity(1, event); },
          dec: function (event) { changeQuantity(-1, event); },
          href: '#room-service-menu',
          onFocus: revealRoomServiceCard,
          open: function (event) {
            if (event) event.preventDefault();
            if (dish.coffeeOptions) {openCoffee(page, dish, event); return;}
            openRoomDish(page, dish, event);
          }
        };
      }) : [],
      roomServiceStatus: page.state.roomServiceStatus || '',
      roomServiceCardsClass: 'room-service__cards pop-row hs' + (mode === '2' ? ' room-service__cards--two' : ''),
      roomServiceRestaurants: visible && !single ? restaurants.slice(0, mode === '3-plus' ? 5 : 2).map(function (restaurant) {
        var index = (page.state.roomServicePhotos || {})[restaurant.id] || 0;
        function pickPhoto(next, event) {
          if (event) event.stopPropagation();
          var photos = Object.assign({}, page.state.roomServicePhotos);
          photos[restaurant.id] = (next + restaurant.photos.length) % restaurant.photos.length;
          page.setState({roomServicePhotos: photos});
        }
        function open(event) {
          if (event && event.target && event.target.closest('button')) return;
          P.go('RoomService.html?restaurant=' + restaurant.id);
        }
        return {
          id: restaurant.id, name: restaurant.name, hours: restaurant.hours, description: restaurant.description,
          photo: 'assets/room-service/' + restaurant.id + '/' + restaurant.photos[index].file,
          photoAlt: restaurant.photos[index].alt, photoNumber: index + 1,
          photoLabel: restaurant.name + ', фото ' + (index + 1) + ' из ' + restaurant.photos.length,
          galleryClass: 'room-service-card__gallery' + (restaurant.photos.length === 1 ? ' room-service-card__gallery--single' : ''),
          galleryOn: restaurant.photos.length > 1,
          indicators: restaurant.photos.length > 1 ? restaurant.photos.map(function (_photo, photoIndex) {
            return {
              label: 'Фото ' + (photoIndex + 1) + ': ' + restaurant.name,
              selected: photoIndex === index ? 'true' : 'false',
              pick: function (event) { pickPhoto(photoIndex, event); }
            };
          }) : [],
          open: open,
          onFocus: revealRoomServiceCard,
          onKey: function (event) {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(event); }
            if (restaurant.photos.length > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              pickPhoto(index + (event.key === 'ArrowLeft' ? -1 : 1), event);
            }
          }
        };
      }) : []
    };
  }
  P.roomServiceValues = roomServiceValues;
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
  var suffix = /(?:Main|Service|Cart|Success|Orders)(Desktop|Tablet)?\.html$/.exec(location.pathname || new URL(location.href).pathname);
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
      Object.assign(values, P.cartSummaryVals());
      ['cartHref', 'backHref', 'homeHref', 'paySrc'].forEach(function (key) {
        if (values[key]) values[key] = P.chainHref(values[key], hotel);
      });
      values.chainHomeHref = P.home(suffix);
      values.myOrdersHref = P.chainHref('Orders' + suffix + '.html', hotel);
      var page = this;
      var popularCollectionOn = page.state.popularCollectionOn !== undefined ? page.state.popularCollectionOn : P.lsGet(popularCollectionKey) === '1';
      values.popularCollectionOn = popularCollectionOn;
      values.popularCollectionAria = popularCollectionOn ? 'true' : 'false';
      values.popularCollectionTrack = 'position: relative; width: 34px; height: 18px; border-radius: 999px; transition: background .2s; background: ' + (popularCollectionOn ? (values.accent || (typeof page.acc === 'function' ? page.acc() : '#1B5EB2')) : '#C9C9CE');
      values.popularCollectionKnob = 'position: absolute; top: 2px; left: ' + (popularCollectionOn ? '18px' : '2px') + '; width: 14px; height: 14px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: left .2s';
      values.togglePopularCollection = function () {
        try { localStorage.setItem(popularCollectionKey, popularCollectionOn ? '0' : '1'); } catch (e) {}
        page.setState({popularCollectionOn: !popularCollectionOn});
      };
      var savedRoomServiceMode = page.state.roomServiceMode !== undefined ? page.state.roomServiceMode : P.lsGet(roomServiceModeKey);
      values.roomServiceMode = ['none', '1', '2', '3-plus'].indexOf(savedRoomServiceMode) !== -1 ? savedRoomServiceMode : '1';
      values.onRoomServiceMode = function (event) {
        var next = event.target.value;
        if (['none', '1', '2', '3-plus'].indexOf(next) === -1) return;
        try { localStorage.setItem(roomServiceModeKey, next); } catch (e) {}
        page.setState({roomServiceMode: next, roomServiceStatus: ''});
      };
      function closeDemoSettings(event) {
        if (event) event.preventDefault();
        var dialog = page.demoSettingsDialogEl;
        if (dialog && dialog.open) dialog.close();
        page.setState({demoSettingsOpen: false});
        var button = page.demoSettingsButtonEl;
        if (button && button.isConnected) button.focus({preventScroll: true});
      }
      values.demoSettingsOpen = !!page.state.demoSettingsOpen;
      values.demoSettingsExpanded = values.demoSettingsOpen ? 'true' : 'false';
      values.openDemoSettings = function () { page.setState({demoSettingsOpen: true}); };
      values.closeDemoSettings = closeDemoSettings;
      values.setDemoSettingsButton = function (element) { page.demoSettingsButtonEl = element; };
      values.setDemoSettingsDialog = function (element) {
        page.demoSettingsDialogEl = element;
        if (!element.open) element.showModal();
      };
      values.onDemoSettingsBackdrop = function (event) {
        if (event.target === event.currentTarget) closeDemoSettings(event);
      };
      values.onDemoSettingsKey = function (event) {
        if (event.key !== 'Tab') return;
        var controls = Array.prototype.filter.call(event.currentTarget.querySelectorAll('button:not([disabled]), select:not([disabled])'), function (element) {
          return element.getClientRects().length > 0;
        });
        var first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };
      return values;
    };
    return Cls;
  };

  P.chainMain = function (Cls, S) {
    Cls.prototype.hotelPhotoCollapsed = function () {
      return !!this.state.chainHeaderCollapsed || ((!network || !!hotel) && window.CAT.cart.count() > 0);
    };
    var flyToCart = Cls.prototype.flyToCart;
    Cls.prototype.flyToCart = function () {
      collapseHotelPhoto(this);
      var args = Array.prototype.slice.call(arguments);
      var extra = args[3];
      if (S && window.innerWidth >= 1024 && (!network || hotel) && !this.errPage() && !(extra && extra.cartAdded)) {
        var wasEmpty = window.CAT.cart.count() === 0;
        window.CAT.cart.add(args[1], extra ? extra.slot : undefined, extra ? extra.qty : undefined);
        args[3] = Object.assign({}, extra, {cartAdded: true, cartWasEmpty: wasEmpty});
      }
      return flyToCart.apply(this, args);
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
      if (prevState.coffeeDish && !this.state.coffeeDish) {
        var coffeeOpener = this.__coffeeOpener;
        if (coffeeOpener && coffeeOpener.isConnected) coffeeOpener.focus({preventScroll: true});
        this.__coffeeOpener = null;
      }
      if (prevState.roomDishId && !this.state.roomDishId) {
        var dishOpener = this.__roomDishOpener;
        if (dishOpener && dishOpener.isConnected) dishOpener.focus({preventScroll: true});
        this.__roomDishOpener = null;
      }
      if (this.__roomServiceFocus && this.rootEl) {
        var pending = this.__roomServiceFocus;
        this.__roomServiceFocus = null;
        var control = this.rootEl.querySelector('[data-room-dish="' + pending.id + '"] [data-dish-action="' + pending.action + '"]');
        if (control) control.focus({preventScroll: true});
      }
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
      Object.assign(values, coffeeValues(this), roomDishValues(this));
      var sidebarEligible = S !== '' && (!network || !!hotel) && !this.errPage();
      values.sidebarCartOn = sidebarEligible && window.CAT.cart.count() > 0;
      values.sidebarLayoutClass = values.sidebarCartOn ? 'storefront-sidebar-layout' : '';
      if (sidebarEligible) values.sideCart = P.cartPageVals(this, S, {checkout: true});
      values.sidebarCheckoutOn = sidebarEligible && values.sideCart.deliveryOpen;
      values.compactHeaderClass = !values.hasPhoto && !this.errPage() ? "chain-header--compact" : "";
      var count = window.CAT.cart.count();
      values.hasCart = count > 0 && !this.errPage();
      var toastDish = window.CAT.byId[this.state.toast];
      if (toastDish && toastDish.roomService) {
        values.toastOn = true;
        values.toast = {
          name: toastDish.name, meta: window.CAT.restaurantById[toastDish.restaurantId].name + ' · 1 шт.', price: window.CAT.money(toastDish.price),
          thumb: 'width: 72px; height: 72px; border-radius: 16px; background: #E4E2DC url(' + toastDish.img + ') center / cover no-repeat'
        };
      }
      ['items', 'popItems'].forEach(function (key) {
        values[key] = values[key].filter(function (card) { return roomServiceMealIds.indexOf(card.id) === -1; });
      });
      values.noResults = values.items.length === 0;
      values.popCount = values.popItems.length + ' ' + window.CAT.plural(values.popItems.length, 'услуга', 'услуги', 'услуг');
      values.subs = values.subs.filter(function (filter) { return filter.label !== 'В номер'; });
      values.hasSubs = values.subs.length > 1;
      values.popTopOn = values.popularCollectionOn && values.popTopOn;
      values.popInOn = values.popularCollectionOn && values.popInOn;
      Object.assign(values, roomServiceValues(this, (!network || !!hotel) && !!values.mainOn && values.roomServiceMode !== 'none', values.roomServiceMode));
      if (!network) {
        values.hotelPage = false;
        values.networkCollectionsOn = false;
        values.networkCityHeroOn = values.networkCityBelowOn = false;
        values.chainPageClass = 'chain-single-hotel';
        values.compactTitleOn = false;
        values.titleStyle += '; white-space: normal; right: 24px; visibility: ' + (values.photoOn ? 'visible' : 'hidden');
        document.title = values.hotelTitle;
        return values;
      }
      values.hotelPage = !!hotel;
      values.networkHref = P.chainHref('Main' + S + '.html', null);
      values.hotelTitle = hotel ? 'Услуги отеля ' + hotel : 'Услуги сети отелей';
      values.chainPageClass = hotel ? 'chain-hotel-page' : 'chain-landing-page';
      values.compactTitleOn = !!hotel && !values.hasPhoto && !this.errPage();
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
