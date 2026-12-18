/* Delivery details editor shares the existing cart dialog shell. */
(function () {
  'use strict';
  var P = window.P;
  var cartPageVals = P.cartPageVals;
  function blank() { return {room: '', fullName: '', phone: '', consent: false}; }
  function normalize(value) {
    value = value || {};
    return {
      room: String(value.room || '').trim(),
      fullName: String(value.fullName || '').trim().replace(/\s+/g, ' '),
      phone: String(value.phone || '').trim(), consent: value.consent === true
    };
  }
  function validate(value) {
    var errors = {};
    if (!value.room) errors.room = 'Укажите номер комнаты';
    if (!value.fullName) errors.fullName = 'Укажите ФИО заказчика';
    var digits = value.phone.replace(/\D/g, '');
    if (!/^[+\d\s()\-]+$/.test(value.phone) || digits.length < 10 || digits.length > 15) {
      errors.phone = 'Укажите корректный номер телефона';
    }
    if (!value.consent) errors.consent = 'Подтвердите согласие на обработку персональных данных';
    return errors;
  }
  P.cartPageVals = function (comp, suffix, options) {
    var values = cartPageVals(comp, suffix);
    var checkout = !!(options && options.checkout);
    var state = comp.state || {};
    var key = 'uslugi-chain-delivery-v1' + (P.chainHotel ? '-hotel-' + P.chainHotel : '');
    var saved = null;
    try {
      var stored = JSON.parse(localStorage.getItem(key));
      if (stored && typeof stored === 'object') {
        var parsed = normalize(stored);
        if (!Object.keys(validate(parsed)).length) saved = parsed;
      }
    } catch (ignore) {}
    var open = !!state.deliveryOpen;
    var draft = state.deliveryDraft || blank();
    var errors = state.deliveryErrors || {};
    function close() {
      if (checkout && comp.__cartDialog && comp.__cartDialog.open) comp.__cartDialog.close();
      comp.__deliveryFocus = 'trigger';
      comp.setState({deliveryOpen: false, deliveryCheckoutGroup: null, deliveryDraft: null, deliveryErrors: {}, deliverySaveError: ''});
    }
    function openDelivery(groupId) {
      comp.__deliveryFocus = 'room';
      comp.setState({deliveryOpen: true, deliveryCheckoutGroup: groupId || null,
        deliveryDraft: saved ? Object.assign({}, saved) : blank(), deliveryErrors: {}, deliverySaveError: ''});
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
        var next = Object.assign({}, comp.state.deliveryDraft || blank());
        next[name] = checked ? event.target.checked : event.target.value;
        var nextErrors = Object.assign({}, comp.state.deliveryErrors);
        delete nextErrors[name];
        comp.setState({deliveryDraft: next, deliveryErrors: nextErrors, deliverySaveError: ''});
      };
    }
    if (checkout) values.groups.forEach(function (group) {
      group.book = function () { openDelivery(group.id); };
    });
    return Object.assign(values, {
      showCart: checkout || !open, deliveryOpen: open,
      cartDialogTitle: open && !checkout ? 'Данные заказчика' : 'Корзина',
      deliverySubmitLabel: 'Сохранить',
      cartBackdropLabel: open ? 'Вернуться в корзину' : 'Закрыть корзину',
      cartDialogClass: (suffix ? 'drw' : 'sheet') + (open ? ' cart-dialog--delivery' : ''),
      deliveryDraft: draft, deliveryErrors: errors,
      deliverySaveError: state.deliverySaveError || '',
      roomInvalid: errors.room ? 'true' : 'false',
      nameInvalid: errors.fullName ? 'true' : 'false',
      phoneInvalid: errors.phone ? 'true' : 'false',
      consentInvalid: errors.consent ? 'true' : 'false',
      nameDescription: 'delivery-name-help' + (errors.fullName ? ' delivery-name-error' : ''),
      roomDescription: errors.room ? 'delivery-room-error' : null,
      phoneDescription: errors.phone ? 'delivery-phone-error' : null,
      consentDescription: errors.consent ? 'delivery-consent-error' : null,
      hasDeliveryDetails: !!saved,
      deliveryRoomLabel: saved ? 'Доставка в номер ' + saved.room : 'В какой номер доставить заказ?',
      deliveryContactLabel: saved ? saved.fullName + ' · ' + saved.phone : '',
      deliveryActionLabel: saved ? 'Изменить данные' : 'Заполнить данные',
      openDelivery: function () { openDelivery(); },
      closeDelivery: close,
      saveDelivery: function (event) {
        if (event) event.preventDefault();
        var next = normalize(comp.state.deliveryDraft);
        var nextErrors = validate(next);
        if (Object.keys(nextErrors).length) {
          comp.__deliveryFocus = Object.keys(nextErrors)[0];
          comp.setState({deliveryErrors: nextErrors, deliverySaveError: ''});
          return false;
        }
        var orderGroup = null;
        if (checkout && comp.state.deliveryCheckoutGroup) {
          var groupId = comp.state.deliveryCheckoutGroup;
          orderGroup = cartPageVals(comp, suffix).groups.find(function (group) { return group.id === groupId; });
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
        if (orderGroup) orderGroup.book();
        return true;
      },
      onDeliveryRoom: change('room'), onDeliveryName: change('fullName'),
      onDeliveryPhone: change('phone'), onDeliveryConsent: change('consent', true),
      setDeliveryRoomEl: focusRef('room'), setDeliveryNameEl: focusRef('fullName'),
      setDeliveryPhoneEl: focusRef('phone'), setDeliveryConsentEl: focusRef('consent'),
      setDeliveryTrigger: focusRef('trigger'),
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
