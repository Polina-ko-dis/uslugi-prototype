/* Delivery details editor shares the existing cart dialog shell. */
(function () {
  'use strict';
  var P = window.P;
  var cartPageVals = P.cartPageVals;
  var paymentMaps = Object.create(null);
  function paymentKey() { return 'uslugi-chain-payment-v1' + (P.chainHotel ? '-hotel-' + P.chainHotel : ''); }
  function payments() {
    var key = paymentKey();
    if (!paymentMaps[key]) {
      try {
        var stored = JSON.parse(localStorage.getItem(key));
        paymentMaps[key] = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
      } catch (ignore) { paymentMaps[key] = {}; }
    }
    return paymentMaps[key];
  }
  function persistPayments() { try { localStorage.setItem(paymentKey(), JSON.stringify(payments())); } catch (ignore) {} }
  P.cartPaymentMethod = function (groupId) { return payments()[groupId] === 'hotel' ? 'hotel' : 'paid'; };
  P.clearCartPayment = function (groupId) { delete payments()[groupId]; persistPayments(); };
  function blank(guestMode) { return normalize({}, guestMode); }
  function normalize(value, guestMode) {
    value = value || {};
    var result = {
      fullName: String(value.fullName || '').trim().replace(/\s+/g, ' '),
      phone: String(value.phone || '').trim(), consent: value.consent === true
    };
    if (guestMode) result.email = String(value.email || '').trim();
    else result.room = String(value.room || '').trim();
    return result;
  }
  function validate(value, guestMode) {
    var errors = {};
    if (!guestMode && !value.room) errors.room = 'Укажите номер комнаты';
    if (!value.fullName) errors.fullName = 'Укажите ФИО заказчика';
    var digits = value.phone.replace(/\D/g, '');
    if (!/^[+\d\s()\-]+$/.test(value.phone) || digits.length < 10 || digits.length > 15) {
      errors.phone = 'Укажите корректный номер телефона';
    }
    if (guestMode && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) errors.email = 'Укажите корректный email';
    if (!value.consent) errors.consent = 'Подтвердите согласие на обработку персональных данных';
    return errors;
  }
  P.cartPageVals = function (comp, suffix, options) {
    var values = cartPageVals(comp, suffix);
    var checkout = !!(options && options.checkout);
    var state = comp.state || {};
    var hotelKey = P.chainHotel ? '-hotel-' + P.chainHotel : '';
    var deliveryKey = 'uslugi-chain-delivery-v1' + hotelKey;
    var guestKey = 'uslugi-chain-guest-v1' + hotelKey;
    function loadDetails(key, guestMode) {
      try {
        var stored = JSON.parse(localStorage.getItem(key));
        if (stored && typeof stored === 'object') {
          var parsed = normalize(stored, guestMode);
          if (!Object.keys(validate(parsed, guestMode)).length) return parsed;
        }
      } catch (ignore) {}
      return null;
    }
    var deliverySaved = loadDetails(deliveryKey, false);
    var guestSaved = loadDetails(guestKey, true);
    var open = !!state.deliveryOpen;
    var activeGroup = values.activeGroups[0];
    var guestMode = open ? state.deliveryDetailsKind === 'services' : !!activeGroup && activeGroup.id === 'services';
    var key = guestMode ? guestKey : deliveryKey;
    var draft = state.deliveryDraft || blank(guestMode);
    var errors = state.deliveryErrors || {};
    function close() {
      if (checkout && comp.__cartDialog && comp.__cartDialog.open) comp.__cartDialog.close();
      comp.__deliveryFocus = comp.__deliveryReturnFocus || 'trigger';
      comp.__deliveryReturnFocus = null;
      comp.setState({deliveryOpen: false, deliveryCheckoutGroup: null, deliveryDetailsKind: null, deliveryEditing: false, deliveryDraft: null, deliveryErrors: {}, deliverySaveError: ''});
    }
    function openDelivery(groupId) {
      var isGuest = groupId ? groupId === 'services' : !!activeGroup && activeGroup.id === 'services';
      var saved = loadDetails(isGuest ? guestKey : deliveryKey, isGuest);
      comp.__deliveryFocus = isGuest ? 'fullName' : 'room';
      comp.setState({deliveryOpen: true, deliveryCheckoutGroup: groupId || (checkout && activeGroup ? activeGroup.id : null),
        deliveryDetailsKind: isGuest ? 'services' : 'room-service', deliveryEditing: !!saved,
        deliveryDraft: saved ? Object.assign({}, saved) : blank(isGuest), deliveryErrors: {}, deliverySaveError: ''});
    }
    function focusRef(name) {
      return function (el) {
        if (el && comp.__deliveryFocus === name) {
          comp.__deliveryFocus = null;
          el.focus();
        }
      };
    }
    function change(name, checked) {
      return function (event) {
        var next = Object.assign({}, comp.state.deliveryDraft || blank(guestMode));
        next[name] = checked ? event.target.checked : event.target.value;
        var nextErrors = Object.assign({}, comp.state.deliveryErrors);
        delete nextErrors[name];
        comp.setState({deliveryDraft: next, deliveryErrors: nextErrors, deliverySaveError: ''});
      };
    }
    values.groups.forEach(function (group) {
      var choices = [{value: 'paid', label: 'Оплата онлайн'}, {value: 'hotel', label: 'На месте'}];
      group.paymentMethod = P.cartPaymentMethod(group.id);
      function choose(value) {
        payments()[group.id] = value;
        persistPayments();
        comp.__cartPaymentFocus = group.id + '-' + value;
        comp.setState({cartPaymentVersion: (comp.state.cartPaymentVersion || 0) + 1});
      }
      group.paymentChips = choices.map(function (choice, index) {
        var checked = choice.value === group.paymentMethod;
        return {
          label: choice.label, checked: checked ? 'true' : 'false', tabIndex: checked ? 0 : -1,
          className: 'cart-payment__chip' + (checked ? ' cart-payment__chip--active' : ''),
          pick: function () { choose(choice.value); },
          setEl: function (el) {
            if (el && comp.__cartPaymentFocus === group.id + '-' + choice.value) {
              comp.__cartPaymentFocus = null; el.focus();
            }
          },
          onKey: function (event) {
            var next;
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = 1 - index;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = 1;
            else return;
            event.preventDefault(); choose(choices[next].value);
          }
        };
      });
      if (!checkout) return;
      var book = group.book;
      var isGuest = group.id === 'services';
      var detailsKey = isGuest ? guestKey : deliveryKey;
      if ((isGuest ? guestSaved : deliverySaved) && group.paymentMethod === 'paid') group.bookLabel = 'Перейти к оплате';
      group.book = function () {
        if (loadDetails(detailsKey, isGuest)) { book(); return; }
        comp.__deliveryReturnFocus = 'trigger';
        openDelivery(group.id);
      };
    });
    return Object.assign(values, {
      showCart: checkout || !open, deliveryOpen: open,
      cartDialogTitle: open && !checkout ? 'Данные заказчика' : 'Корзина',
      deliverySubmitLabel: guestMode && state.deliveryEditing && !checkout ? 'Изменить' : 'Сохранить',
      cartBackdropLabel: open ? 'Вернуться в корзину' : 'Закрыть корзину',
      cartDialogClass: (suffix ? 'drw' : 'sheet') + (open ? ' cart-dialog--delivery' : ''),
      deliveryDraft: draft, deliveryErrors: errors,
      deliverySaveError: state.deliverySaveError || '',
      roomInvalid: errors.room ? 'true' : 'false',
      nameInvalid: errors.fullName ? 'true' : 'false',
      phoneInvalid: errors.phone ? 'true' : 'false',
      emailInvalid: errors.email ? 'true' : 'false',
      consentInvalid: errors.consent ? 'true' : 'false',
      nameDescription: [guestMode ? null : 'delivery-name-help', errors.fullName ? 'delivery-name-error' : null].filter(Boolean).join(' ') || null,
      roomDescription: errors.room ? 'delivery-room-error' : null,
      phoneDescription: errors.phone ? 'delivery-phone-error' : null,
      emailDescription: errors.email ? 'delivery-email-error' : null,
      consentDescription: errors.consent ? 'delivery-consent-error' : null,
      hasDeliveryDetails: !!deliverySaved, needsDeliveryDetails: !deliverySaved,
      deliveryRoomOn: !guestMode, deliveryEmailOn: guestMode, deliveryNameHelpOn: !guestMode,
      hasGuestDetails: !!guestSaved, needsGuestDetails: !guestSaved,
      guestName: guestSaved ? guestSaved.fullName : '',
      guestConfirmationLabel: guestSaved ? 'Подтверждение придёт на ' + guestSaved.email : '',
      deliveryRoomLabel: deliverySaved ? 'Доставка в номер ' + deliverySaved.room : 'В какой номер доставить заказ?',
      deliveryContactLabel: deliverySaved ? deliverySaved.fullName + ' · ' + deliverySaved.phone : '',
      deliveryActionLabel: deliverySaved ? 'Изменить данные' : 'Заполнить данные',
      openDelivery: function () {
        comp.__deliveryReturnFocus = checkout ? 'editTrigger' : 'trigger';
        openDelivery();
      },
      closeDelivery: close,
      saveDelivery: function (event) {
        if (event) event.preventDefault();
        var next = normalize(comp.state.deliveryDraft, guestMode);
        var nextErrors = validate(next, guestMode);
        if (Object.keys(nextErrors).length) {
          comp.__deliveryFocus = Object.keys(nextErrors)[0];
          comp.setState({deliveryErrors: nextErrors, deliverySaveError: ''});
          return false;
        }
        if (checkout && comp.state.deliveryCheckoutGroup) {
          var groupId = comp.state.deliveryCheckoutGroup;
          var orderGroup = cartPageVals(comp, suffix).groups.find(function (group) { return group.id === groupId; });
          if (!orderGroup) {
            comp.setState({deliverySaveError: 'В этом разделе больше нет услуг. Закройте окно и проверьте корзину.'});
            return false;
          }
        }
        try { localStorage.setItem(key, JSON.stringify(next)); }
        catch (error) {
          comp.setState({deliverySaveError: 'Не удалось сохранить данные. Попробуйте ещё раз.'});
          return false;
        }
        close();
        return true;
      },
      onDeliveryRoom: change('room'), onDeliveryName: change('fullName'),
      onDeliveryPhone: change('phone'), onDeliveryConsent: change('consent', true),
      onDeliveryEmail: change('email'),
      setDeliveryRoomEl: focusRef('room'), setDeliveryNameEl: focusRef('fullName'),
      setDeliveryPhoneEl: focusRef('phone'), setDeliveryConsentEl: focusRef('consent'),
      setDeliveryEmailEl: focusRef('email'),
      setDeliveryTrigger: focusRef('trigger'),
      setDeliveryEditTrigger: focusRef('editTrigger'),
      setCartDialog: function (el) {
        comp.__cartDialog = el;
        if (checkout && el && !el.open) el.showModal();
      },
      onCheckoutBackdrop: function (event) { if (event.target === event.currentTarget) close(); },
      onCheckoutCancel: function (event) { event.preventDefault(); close(); },
      onCartBackdrop: function (event) {
        if (comp.state.deliveryOpen) { event.preventDefault(); close(); }
      },
      onCartDialogKey: function (event) {
        if (!comp.state.deliveryOpen) return;
        if (event.key === 'Escape') {
          event.preventDefault(); event.stopPropagation(); close(); return;
        }
        if (event.key !== 'Tab' || options && options.inline || !comp.__cartDialog) return;
        var controls = comp.__cartDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]');
        var first = controls[0], last = controls[controls.length - 1];
        if (first && event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (last && !event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
  };
})();
