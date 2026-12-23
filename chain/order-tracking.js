/* Local room-service demo: three 5-second transitions and order-scoped feedback. */
(function () {
  'use strict';
  var labels = ['Заказ принят', 'Заказ готовится', 'Заказ несут в номер', 'Заказ доставлен'];
  var hints = ['Передали ваш заказ в ресторан', 'На кухне готовят ваш заказ', 'Скоро постучим в вашу дверь', 'Приятного аппетита!'];
  var colors = ['#E6B541', '#A3AD49', '#61A652', '#1E9E5A'];
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  function hotelScope() {
    var network = !window.ChainVersion || window.ChainVersion.networkEnabled !== false;
    return network ? new URLSearchParams(location.search).get('hotel') || 'single' : 'single';
  }
  function roomServiceOrder(order) {
    return !!(order && window.CAT.restaurantById[order.restaurantId] && order.lines && order.lines.length &&
      order.lines.every(function (line) {
        var item = window.CAT.byId[line.id];
        return item && item.roomService && item.restaurantId === order.restaurantId;
      }));
  }
  function activeOrder() {
    var key = 'uslugi-chain-active-order-v1:' + hotelScope();
    var saved = read(key);
    if (roomServiceOrder(saved)) {
      var previous = saved.guest;
      window.CAT.restoreOrderGuest(saved);
      if (saved.guest !== previous) {
        try { localStorage.setItem(key, JSON.stringify(saved)); } catch (_) {}
      }
      return saved;
    }
    var last = window.CAT.cart.lastOrder();
    return roomServiceOrder(last) ? last : null;
  }
  function receiptOrder() {
    var requested = new URLSearchParams(location.search).get('order');
    var active = requested && activeOrder();
    var pathname = location.pathname || (location.href ? new URL(location.href).pathname : '');
    if (!requested && /\/Orders(?:Desktop|Tablet)?\.html$/.test(pathname)) return activeOrder() || window.CAT.cart.lastOrder() || window.CAT.cart.orders()[0] || null;
    return active && active.no === requested ? active : window.CAT.cart.lastOrder();
  }
  function stop(comp) {
    if (comp.__trackingTimer != null) clearTimeout(comp.__trackingTimer);
    comp.__trackingTimer = null;
  }
  function values(comp, view, selectedOrder, options) {
    var manualFeedback = !!(options && options.manualFeedback);
    var order = selectedOrder || receiptOrder();
    var on = !!(view.isDone && roomServiceOrder(order));
    if (!on) { stop(comp); return Object.assign({}, view, {trackingOn: false}); }
    var hotel = hotelScope();
    var activeKey = 'uslugi-chain-active-order-v1:' + hotel;
    var previous = read(activeKey);
    if (!comp.__ordersHistorical && (!previous || previous.no !== order.no || previous.createdAt !== order.createdAt)) {
      try { localStorage.setItem(activeKey, JSON.stringify(order)); } catch (_) {}
    }
    var identity = hotel + ':' + order.no + ':' + (order.createdAt || 'legacy');
    if (comp.__trackingIdentity !== identity) {
      stop(comp);
      comp.__trackingIdentity = identity;
      var progressKey = 'uslugi-chain-order-start-v1:' + identity;
      var savedStart = read(progressKey);
      comp.__trackingStart = Number.isFinite(order.createdAt) ? order.createdAt :
        (Number.isFinite(savedStart) ? savedStart : Date.now());
      if (!Number.isFinite(order.createdAt) && !Number.isFinite(savedStart)) {
        try { localStorage.setItem(progressKey, JSON.stringify(comp.__trackingStart)); } catch (_) {}
      }
      comp.__trackingFeedbackKey = 'uslugi-chain-order-feedback-v1:' + identity;
      comp.__trackingFeedback = null;
      comp.__feedbackDraft = {rating: 0, comment: '', error: ''};
    }
    if (!comp.__trackingFeedback) {
      var saved = read(comp.__trackingFeedbackKey);
      if (saved && Number.isInteger(saved.rating) && saved.rating >= 1 && saved.rating <= 5) comp.__trackingFeedback = saved;
    }
    function stepNow() { return Math.min(3, Math.max(0, Math.floor((Date.now() - comp.__trackingStart) / 5000))); }
    var step = stepNow(), draft = comp.__feedbackDraft, submitted = comp.__trackingFeedback;
    if (step === 3) stop(comp);
    function refresh() { comp.setState({trackingTick: Date.now()}); }
    function submit(event) {
      if (event && event.preventDefault) event.preventDefault();
      if (stepNow() !== 3 || comp.__trackingFeedback || draft.rating < 1 || draft.rating > 5) return false;
      var comment = manualFeedback || draft.rating <= 3 ? draft.comment.trim() : '';
      if (draft.rating <= 3 && !comment) {
        draft.error = 'Расскажите, что нам улучшить.';
        comp.__feedbackFocusComment = true; refresh(); return false;
      }
      var feedback = {orderNo: order.no, restaurantId: order.restaurantId, hotelId: hotel,
        rating: draft.rating, comment: comment, submittedAt: Date.now()};
      try { localStorage.setItem(comp.__trackingFeedbackKey, JSON.stringify(feedback)); }
      catch (_) { draft.error = 'Не удалось отправить отзыв. Попробуйте ещё раз.'; refresh(); return false; }
      comp.__trackingFeedback = feedback;
      draft.error = ''; comp.__feedbackFocusThanks = true; refresh(); return true;
    }
    return Object.assign({}, view, {
      trackingOn: true, trackingStep: step, trackingTitle: labels[step], trackingHint: hints[step], trackingColor: colors[step],
      trackingDeliveredAt: comp.__trackingStart + (labels.length - 1) * 5000,
      trackingStyle: '--tracking-color: ' + colors[step] + '; --tracking-progress: ' + (step * 25) + '%; --tracking-step: ' + step + '; background: ' + view.blockBg + '; border-radius: ' + view.rBlock,
      trackingSteps: labels.map(function (label, index) {
        return {label: label, checked: index < step || step === 3, marker: index < step || step === 3 ? '' : String(index + 1),
          className: 'order-tracking__step' + (index <= step ? ' is-reached' : '') + (index === step ? ' is-current' : ''),
          current: index === step ? 'step' : null};
      }),
      setTrackingEl: function (el) {
        if (!el || el.isConnected === false || stepNow() === 3) { stop(comp); return; }
        if (comp.__trackingTimer != null) return;
        var elapsed = Math.max(0, Date.now() - comp.__trackingStart);
        comp.__trackingTimer = setTimeout(function () {
          comp.__trackingTimer = null;
          if (el.isConnected !== false) refresh();
        }, 5000 - elapsed % 5000);
      },
      ratingOn: step === 3 && !submitted,
      ratingValue: draft.rating,
      ratingStars: [1, 2, 3, 4, 5].map(function (rating) {
        return {label: 'Оценить на ' + rating + ' из 5',
          pressed: rating === draft.rating ? 'true' : 'false',
          className: 'order-rating__star' + (rating <= draft.rating ? ' is-selected' : ''),
          pick: function () {
            if (stepNow() !== 3 || comp.__trackingFeedback) return;
            draft.rating = rating; draft.error = '';
            if (rating >= 4 && !manualFeedback) submit();
            else { if (rating <= 3) comp.__feedbackFocusComment = true; refresh(); }
          }};
      }),
      feedbackCommentOn: step === 3 && !submitted && draft.rating >= 1 && draft.rating <= 3,
      feedbackComment: draft.comment,
      feedbackError: draft.error,
      feedbackInvalid: draft.error ? 'true' : 'false',
      onFeedbackComment: function (event) { draft.comment = event.target.value.slice(0, 2000); draft.error = ''; refresh(); },
      setFeedbackComment: function (el) {
        if (el && comp.__feedbackFocusComment) { comp.__feedbackFocusComment = false; el.focus(); }
      },
      submitFeedback: submit,
      feedbackThanks: step === 3 && !!submitted,
      feedbackRating: submitted ? submitted.rating : 0,
      feedbackMessage: submitted && submitted.rating <= 3 ? 'Спасибо за отзыв, постараемся стать лучше.' : 'Спасибо за ваш отзыв',
      setFeedbackThanks: function (el) {
        if (el && comp.__feedbackFocusThanks) { comp.__feedbackFocusThanks = false; el.focus(); }
      }
    });
  }
  window.OrderTracking = {values: values, stop: stop, activeOrder: activeOrder, receiptOrder: receiptOrder};
})();
