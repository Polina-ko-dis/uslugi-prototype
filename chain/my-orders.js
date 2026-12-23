/* Local receipts and page-based account forms; credentials never leave the form. */
(function () {
  'use strict';
  function identity(order) { return order.no + ':' + (order.createdAt || 0); }
  function surfaceStyle(view) {
    return '--delivery-accent: ' + view.accent + '; --delivery-accent-text: ' + view.accentText + '; --orders-surface: ' + view.blockBg + '; --orders-radius: ' + view.rBlock;
  }
  function compactHeading(order) {
    var date = typeof order.createdAt === 'number' && order.createdAt > 0 ? new Date(order.createdAt) : null;
    var heading = 'Заказ № ' + order.no;
    if (date && isFinite(date.getTime())) {
      var fields = {};
      new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow'
      }).formatToParts(date).forEach(function (part) {fields[part.type] = part.value;});
      heading = fields.day + ' ' + fields.month + ' ' + fields.year + ' в ' + fields.hour + ':' + fields.minute;
    }
    var room = order.guest && typeof order.guest.room === 'string' ? order.guest.room.trim() : '';
    return heading + (room ? ' • Комната ' + room : '');
  }
  function stopRatingMotion(comp) {
    (comp.__ordersRatingAnimations || []).forEach(function (animation) {animation.cancel();});
    comp.__ordersRatingAnimations = []; comp.__ordersRatingFlight = null;
  }
  function ratingAction(comp, action, id) {
    return function (event) {
      stopRatingMotion(comp);
      var source = comp.__ordersRatingStars;
      var card = source && source.isConnected !== false && source.closest('.my-orders-order');
      if (card) {
        var origin = card.getBoundingClientRect();
        comp.__ordersRatingFlight = {id: id, stars: Array.from(source.querySelectorAll('svg'), function (star) {
          var rect = star.getBoundingClientRect();
          return {x: rect.left - origin.left + rect.width / 2, y: rect.top - origin.top + rect.height / 2, width: rect.width};
        })};
      }
      var result = action(event);
      if (!comp.__trackingFeedback) comp.__ordersRatingFlight = null;
      return result;
    };
  }
  function dismissFeedback(comp, restoreFocus) {
    comp.__ordersFeedbackOrder = null;
    var dialog = comp.__ordersFeedbackDialog;
    comp.__ordersFeedbackDialog = null;
    if (dialog && dialog.open) dialog.close();
    comp.__ordersFeedbackReturn = !!restoreFocus;
  }
  function feedbackPopupValues(comp, view, order, id, editable) {
    if (comp.__ordersFeedbackOrder && (!editable || comp.__ordersFeedbackOrder !== id)) dismissFeedback(comp, false);
    var open = editable && comp.__ordersFeedbackOrder === id;
    var feedback = open ? window.OrderTracking.values(comp, view, order, {manualFeedback: true}) : null;
    var required = !!(feedback && feedback.ratingValue >= 1 && feedback.ratingValue <= 3);
    function refresh() {comp.setState({ordersFeedbackTick: (comp.state.ordersFeedbackTick || 0) + 1});}
    function close() {dismissFeedback(comp, true); refresh();}
    return {
      ordersRatingEditable: editable, ordersRatingReadonly: !editable,
      ordersRatingTriggerLabel: 'Оценить заказ № ' + order.no,
      ordersFeedbackOpen: !!open, ordersFeedbackDialogId: id + '-feedback-dialog',
      ordersFeedbackTitleId: id + '-feedback-title', ordersFeedbackHintId: id + '-feedback-hint',
      ordersOpenFeedback: function () {
        if (!editable || comp.__trackingFeedback) return;
        comp.__ordersFeedbackOrder = id; refresh();
      },
      setOrdersRatingTrigger: function (el) {
        comp.__ordersRatingTrigger = el;
        if (el && comp.__ordersFeedbackReturn) {comp.__ordersFeedbackReturn = false; el.focus();}
      },
      ordersFeedbackStars: feedback ? feedback.ratingStars : [],
      ordersPopupFeedbackComment: feedback ? feedback.feedbackComment : '',
      ordersPopupFeedbackError: feedback ? feedback.feedbackError : '',
      ordersPopupFeedbackInvalid: feedback ? feedback.feedbackInvalid : 'false',
      ordersFeedbackCommentRequired: required ? 'true' : 'false',
      ordersFeedbackCommentHint: required ? 'Обязательный комментарий' : 'Необязательно. При оценке 1–3 комментарий обязателен.',
      ordersChangePopupComment: feedback && feedback.onFeedbackComment,
      setOrdersPopupComment: feedback && feedback.setFeedbackComment,
      setOrdersPopupStars: function (el) {
        if (el && comp.__ordersFeedbackFocusStars) {
          comp.__ordersFeedbackFocusStars = false;
          var first = el.querySelector('button'); if (first) first.focus();
        }
      },
      ordersSubmitPopupFeedback: function (event) {
        if (!feedback) return false;
        if (event) event.preventDefault();
        if (!feedback.ratingValue) {
          comp.__feedbackDraft.error = 'Поставьте оценку от 1 до 5.';
          comp.__ordersFeedbackFocusStars = true; refresh(); return false;
        }
        if (!feedback.submitFeedback(event)) return false;
        dismissFeedback(comp, false); refresh(); return true;
      },
      ordersClosePopupFeedback: close,
      ordersCancelPopupFeedback: function (event) {if (event) event.preventDefault(); close();},
      ordersFeedbackBackdrop: function (event) {
        if (event.target !== event.currentTarget) return;
        var rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
      },
      setOrdersFeedbackDialog: function (el) {
        comp.__ordersFeedbackDialog = el;
        if (el && !el.open) el.showModal();
      }
    };
  }
  function cardValues(comp, view, order) {
    var compact = window.OrderCompact.values(comp, view);
    var restaurant = order && window.CAT.restaurantById[order.restaurantId];
    var savedRating = view.feedbackRating || 0;
    var id = ('order-' + identity(order)).replace(/[^a-zA-Z0-9_-]/g, '-');
    var failed = view.isFail, checking = view.isChecking || view.loading;
    var background = failed ? '#FDE8E6' : checking ? '#E3EDFB' : view.isDone ? '#DFF3E7' : '#FDF0D5';
    var color = failed ? '#A8261D' : checking ? '#1D4F8F' : view.isDone ? '#17633B' : '#8A5300';
    var heading = compact ? compactHeading(order) : 'Заказ № ' + order.no;
    var popup = feedbackPopupValues(comp, view, order, id, !!(compact && !savedRating && view.ratingOn));
    return Object.assign({}, view, popup, {
      ordersStyle: surfaceStyle(view),
      ordersCardClass: 'my-orders-order' + (compact ? ' my-orders-order--compact' : ''),
      ordersCompact: compact, ordersExpanded: !compact,
      ordersHeaderRatingOn: compact || !!view.feedbackThanks,
      ordersCompactItems: (order.lines || []).filter(function (line) {return window.CAT.byId[line.id];})
        .map(function (line) {var item = window.CAT.byId[line.id]; return {img: item.img, name: item.name};}),
      ordersTitleId: id + '-title', ordersFeedbackInputId: id + '-comment', ordersFeedbackErrorId: id + '-error',
      ordersReceiptHeading: heading,
      ordersReceiptTitle: heading + (!compact && restaurant ? ' · ' + restaurant.name : ''),
      ordersExpandedRestaurant: !compact && !!restaurant,
      ordersCompactMeta: ['№ ' + order.no, restaurant && restaurant.name, view.orderTotal || window.CAT.money(order.total || 0)].filter(Boolean).join(' • '),
      ordersReceiptRestaurant: restaurant ? restaurant.name : '',
      ordersReceiptStatusOn: !restaurant,
      trackingHint: view.trackingStep === 3 ? '' : view.trackingHint,
      ordersReceiptStatus: view.loading ? 'Проверяем оплату' : view.title || 'Заказ подтвержден',
      ordersReceiptStatusStyle: 'background: ' + background + '; color: ' + color,
      ordersSavedRatingLabel: savedRating ? 'Ваша оценка: ' + savedRating + ' из 5' : 'Заказ пока не оценён',
      ratingStars: (view.ratingStars || []).map(function (star) {
        return Object.assign({}, star, {pick: ratingAction(comp, star.pick, id)});
      }),
      submitFeedback: view.submitFeedback && ratingAction(comp, view.submitFeedback, id),
      setOrdersRatingStars: function (el) {comp.__ordersRatingStars = el;},
      setOrdersSavedRating: function (el) {
        if (!el) return;
        var flight = comp.__ordersRatingFlight;
        comp.__ordersRatingFlight = null;
        if (view.setFeedbackThanks) view.setFeedbackThanks(el);
        if (!flight || flight.id !== id || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
        var card = el.closest('.my-orders-order');
        if (!card) return;
        var origin = card.getBoundingClientRect();
        comp.__ordersRatingAnimations = Array.from(el.querySelectorAll('.order-rating__star'), function (star, index) {
          var from = flight.stars[index], rect = star.getBoundingClientRect();
          if (!from || !rect.width || !from.width || !star.animate) return null;
          var x = from.x - (rect.left - origin.left + rect.width / 2);
          var y = from.y - (rect.top - origin.top + rect.height / 2);
          return star.animate([
            {transform: 'translate(' + x + 'px, ' + y + 'px) scale(' + from.width / rect.width + ')'},
            {transform: 'none'}
          ], {duration: 580, delay: index * 12, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both'});
        }).filter(Boolean);
      },
      ordersSavedRatingStars: [1, 2, 3, 4, 5].map(function (rating) {
        return {selected: rating <= savedRating, className: 'order-rating__star' + (rating <= savedRating ? ' is-selected' : '')};
      })
    });
  }
  function stopChildren(page) {
    stopRatingMotion(page);
    dismissFeedback(page, false);
    window.OrderCompact.stop(page);
    Object.keys(page.__ordersChildren || {}).forEach(function (key) {
      var child = page.__ordersChildren[key];
      stopRatingMotion(child);
      dismissFeedback(child, false);
      window.OrderCompact.stop(child);
      window.OrderTracking.stop(child); clearTimeout(child._payT);
    });
  }
  function cards(page, view, orders, selected, suffix) {
    if (!page.baseVals || !page.payVals) return [];
    var children = page.__ordersChildren || (page.__ordersChildren = {}), used = {};
    var result = orders.map(function (order) {
      if (selected && identity(selected) === identity(order) && view.orderNo === order.no) return cardValues(page, view, order);
      var key = identity(order), child = children[key]; used[key] = true;
      if (!child) {
        child = Object.create(page);
        child.state = {}; child.__trackingIdentity = null; child.__trackingTimer = null; child._payT = null;
        child.__ordersCompactTimer = null; child.__ordersCompactReceipt = null;
        child.__ordersRatingAnimations = []; child.__ordersRatingFlight = null; child.__ordersRatingStars = null;
        child.__ordersFeedbackOrder = null; child.__ordersFeedbackDialog = null;
        child.__ordersRatingTrigger = null; child.__ordersFeedbackReturn = false; child.__ordersFeedbackFocusStars = false;
        child.__ordersHistorical = true;
        child.setState = function (patch) {
          Object.assign(child.state, typeof patch === 'function' ? patch(child.state) : patch);
          page.setState({ordersTick: (page.state.ordersTick || 0) + 1});
        };
        children[key] = child;
      }
      child.__ordersOrder = order;
      child.props = Object.assign({}, page.props, {status: order.status || 'confirmed', payment: order.payment || 'paid'});
      var base = page.baseVals.call(child);
      var paid = Object.assign({}, base, page.payVals.call(child, base));
      var tracked = window.OrderTracking.values(child, paid, order);
      return cardValues(child, tracked, order);
    });
    Object.keys(children).forEach(function (key) {
      if (used[key]) return;
      stopRatingMotion(children[key]);
      dismissFeedback(children[key], false);
      window.OrderCompact.stop(children[key]);
      window.OrderTracking.stop(children[key]); clearTimeout(children[key]._payT); delete children[key];
    });
    return result;
  }
  function values(page, view, suffix) {
    window.OrderCompact.mount(page);
    var orders = window.CAT.cart.orders();
    var order = window.OrderTracking.receiptOrder() || orders[0], register = !!page.state.ordersRegister;
    var authOpen = !!page.state.ordersAuthOpen;
    var guestOrder = orders[orders.length - 1] || order;
    var guest = guestOrder ? guestOrder.guest : {};
    var fields = [['fullName', 'ФИО'], ['email', 'Электронная почта'], ['phone', 'Номер телефона'], ['room', 'Номер комнаты']];
    var guestDetails = fields.filter(function (field) {return field[0] === 'phone' || typeof guest[field[0]] === 'string' && guest[field[0]].trim();})
      .map(function (field) {return {label: field[1], value: typeof guest[field[0]] === 'string' && guest[field[0]].trim() || '—'};});
    function contact(name) {return typeof guest[name] === 'string' ? guest[name].trim() : '';}
    var draft = page.state.ordersDraft || {email: contact('email'), password: '', firstName: '', lastName: '', phone: contact('phone'), consent: false, news: true};
    if (authOpen) { window.OrderTracking.stop(page); stopChildren(page); }
    var errors = page.state.ordersErrors || {};
    function change(name, checkbox) {
      return function (event) {
        var next = Object.assign({}, page.state.ordersDraft || draft);
        next[name] = checkbox ? event.target.checked : event.target.value;
        var nextErrors = Object.assign({}, page.state.ordersErrors); delete nextErrors[name];
        page.setState({ordersDraft: next, ordersErrors: nextErrors, ordersAuthMessage: ''});
      };
    }
    function focus(name) {return function (el) {if (el && page.__ordersFocus === name) {page.__ordersFocus = null; el.focus();}};}
    function openAuth(registration) {
      page.__ordersAuthReturn = registration ? 'guest-register' : 'guest-login';
      page.__ordersFocus = 'title';
      page.setState({ordersAuthOpen: true, ordersRegister: registration, ordersErrors: {}, ordersAuthMessage: ''});
    }
    var out = Object.assign({}, order && !authOpen ? cardValues(page, view, order) : view, {
      ordersAccountHref: window.P.chainHref('Orders' + suffix + '.html', window.P.chainHotel),
      ordersBackHref: window.P.home(suffix), ordersHasOrder: !!order && !authOpen, ordersLoginOn: !order || authOpen,
      ordersGuestOn: !!order && !authOpen, ordersGuestDetails: guestDetails,
      ordersCards: authOpen ? [] : cards(page, view, orders, order, suffix),
      ordersMultipleOn: !authOpen && orders.length > 1,
      ordersListClass: 'my-orders-list' + (orders.length > 1 ? ' my-orders-list--grouped' : ''),
      ordersListLabelledBy: !authOpen && orders.length > 1 ? 'orders-list-title' : null,
      ready: order ? true : view.ready, loading: order ? false : view.loading,
      ordersReturnToOrderOn: !!order && authOpen, ordersBackToServicesOn: !order || !authOpen,
      ordersOpenRegister: function () {openAuth(true);}, ordersOpenLogin: function () {openAuth(false);},
      ordersReturnToOrder: function () {
        page.__ordersFocus = page.__ordersAuthReturn || 'guest-login';
        page.setState({ordersAuthOpen: false, ordersErrors: {}, ordersAuthMessage: ''});
      },
      setOrdersGuestRegister: focus('guest-register'), setOrdersGuestLogin: focus('guest-login'),
      ordersRegisterOn: register, ordersAuthTitle: register ? 'Регистрация' : 'Вход в личный кабинет',
      ordersSubmitLabel: register ? 'Зарегистрироваться' : 'Войти',
      ordersSwitchLabel: register ? 'Войти' : 'Зарегистрироваться',
      ordersSwitchPrompt: register ? 'Есть аккаунт?' : 'Нет аккаунта?',
      ordersDraft: draft, ordersErrors: errors, ordersAuthMessage: page.state.ordersAuthMessage || '',
      ordersPasswordType: page.state.ordersPasswordVisible ? 'text' : 'password',
      ordersPasswordLabel: page.state.ordersPasswordVisible ? 'Скрыть пароль' : 'Показать пароль',
      ordersPasswordPressed: page.state.ordersPasswordVisible ? 'true' : 'false',
      ordersPasswordAutocomplete: register ? 'new-password' : 'current-password',
      ordersStyle: surfaceStyle(view),
      ordersTogglePassword: function () {page.setState({ordersPasswordVisible: !page.state.ordersPasswordVisible});},
      ordersToggleAuth: function () {
        page.__ordersFocus = 'title';
        page.setState({ordersRegister: !page.state.ordersRegister, ordersErrors: {}, ordersAuthMessage: ''});
      },
      ordersSubmit: function (event) {
        if (event) event.preventDefault();
        var data = page.state.ordersDraft || draft, next = {};
        if (register && !data.firstName.trim()) next.firstName = 'Укажите имя';
        if (register && !data.lastName.trim()) next.lastName = 'Укажите фамилию';
        if (register && (!/^[+\d\s()\-]+$/.test(data.phone) || data.phone.replace(/\D/g, '').length < 10 || data.phone.replace(/\D/g, '').length > 15)) next.phone = 'Укажите корректный номер телефона';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) next.email = 'Укажите корректную электронную почту';
        if (!data.password) next.password = 'Введите пароль';
        if (register && data.password && data.password.length < 8) next.password = 'Пароль должен содержать не менее 8 символов';
        if (register && !data.consent) next.consent = 'Подтвердите согласие на обработку персональных данных';
        var first = Object.keys(next)[0];
        page.__ordersFocus = first || 'message';
        page.setState({ordersErrors: next, ordersAuthMessage: first ? '' : 'Вход в личный кабинет пока не подключён в прототипе.'});
        return false;
      },
      ordersProvider: function (event) {
        page.__ordersFocus = 'message';
        page.setState({ordersAuthMessage: 'Вход через ' + event.currentTarget.getAttribute('data-provider') + ' пока не подключён в прототипе.'});
      },
      setOrdersTitle: focus('title'), setOrdersMessage: focus('message')
    });
    ['email', 'password', 'firstName', 'lastName', 'phone', 'consent', 'news'].forEach(function (name) {
      var cap = name.charAt(0).toUpperCase() + name.slice(1);
      out['ordersChange' + cap] = change(name, name === 'consent' || name === 'news');
      out['orders' + cap + 'Invalid'] = errors[name] ? 'true' : 'false';
      out['setOrders' + cap] = focus(name);
    });
    return out;
  }
  window.MyOrders = {values: values, destroy: function (page) {stopChildren(page); window.OrderCompact.destroy(page);}};
})();
