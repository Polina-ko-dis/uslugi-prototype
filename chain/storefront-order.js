/* Compact view of the same order clock used by the confirmation screen. */
(function () {
  'use strict';
  function clearExpiry(comp) {
    if (comp.__storefrontOrderExpiryTimer != null) clearTimeout(comp.__storefrontOrderExpiryTimer);
    comp.__storefrontOrderExpiryTimer = null;
  }
  function clearAnchor(comp) {
    if (comp.__storefrontOrderObserver) comp.__storefrontOrderObserver.disconnect();
    comp.__storefrontOrderObserver = null;
    comp.__storefrontOrderEl = null;
  }
  function values(comp, view, suffix) {
    var network = !window.ChainVersion || window.ChainVersion.networkEnabled !== false;
    var eligible = (suffix === 'Tablet' || suffix === 'Desktop') && !view.errPage && (!network || !!window.P.chainHotel);
    var order = eligible && window.OrderTracking.activeOrder();
    if (!order) {
      window.OrderTracking.stop(comp);
      clearExpiry(comp);
      clearAnchor(comp);
      return Object.assign({}, view, {storefrontOrderOn: false});
    }
    var previousIdentity = comp.__trackingIdentity;
    var tracking = window.OrderTracking.values(comp, Object.assign({}, view, {isDone: true}), order);
    var identity = comp.__trackingIdentity;
    if (previousIdentity !== identity) clearExpiry(comp);
    var delivered = tracking.trackingStep === 3;
    var expiresAt = tracking.trackingDeliveredAt + 5 * 60 * 1000;
    var dismissalKey = 'uslugi-chain-order-rating-dismissed-v1:' + identity;
    var dismissed = comp.__storefrontOrderDismissed === identity;
    try { dismissed = dismissed || localStorage.getItem(dismissalKey) === '1'; } catch (_) {}
    var thanksOn = tracking.feedbackThanks && comp.__storefrontOrderReview === identity;
    if (!tracking.trackingOn || (tracking.feedbackThanks && !thanksOn) || (delivered && (dismissed || Date.now() >= expiresAt))) {
      window.OrderTracking.stop(comp);
      clearExpiry(comp);
      clearAnchor(comp);
      return Object.assign({}, view, {storefrontOrderOn: false});
    }
    var restaurant = window.CAT.restaurantById[order.restaurantId];
    var href = window.P.chainHref('Success' + suffix + '.html?order=' + encodeURIComponent(order.no), window.P.chainHotel);
    return Object.assign({}, view, {
      storefrontOrderOn: true,
      storefrontOrder: {
        className: 'storefront-order' + (delivered ? ' storefront-order--delivered' : ''),
        restaurant: restaurant.name,
        status: tracking.trackingTitle,
        progressOn: !delivered,
        ratingOn: tracking.ratingOn,
        closeOn: delivered,
        close: function () {
          if (!delivered) return;
          comp.__storefrontOrderDismissed = identity;
          try { localStorage.setItem(dismissalKey, '1'); } catch (_) {}
          window.OrderTracking.stop(comp);
          clearExpiry(comp);
          clearAnchor(comp);
          comp.setState({storefrontOrderTick: Date.now()});
        },
        ratingStars: tracking.ratingOn ? tracking.ratingStars.map(function (star, index) {
          return {
            label: star.label, pressed: star.pressed,
            className: 'storefront-order__star' + (index < tracking.ratingValue ? ' is-selected' : ''),
            pick: function () { comp.__storefrontOrderReview = identity; star.pick(); }
          };
        }) : [],
        feedbackCommentOn: tracking.feedbackCommentOn,
        feedbackComment: tracking.feedbackComment,
        feedbackInvalid: tracking.feedbackInvalid,
        feedbackError: tracking.feedbackError,
        onFeedbackComment: tracking.onFeedbackComment,
        setFeedbackComment: tracking.setFeedbackComment,
        submitFeedback: function (event) { comp.__storefrontOrderReview = identity; return tracking.submitFeedback(event); },
        thanksOn: thanksOn,
        feedbackMessage: tracking.feedbackMessage,
        setFeedbackThanks: tracking.setFeedbackThanks,
        href: href,
        aria: restaurant.orderTitle + '. ' + tracking.trackingTitle + '. Открыть заказ',
        style: '--tracking-color: ' + tracking.trackingColor + '; --storefront-order-accent: ' + view.accent + '; --storefront-order-on-accent: ' + view.accentText,
        segments: [0, 1, 2, 3].map(function (index) {
          return {className: 'storefront-order__segment' + (index <= tracking.trackingStep ? ' is-reached' : '')};
        }),
        setEl: function (el) {
          if (!el) return;
          var header = el.closest && el.closest('.storefront-header');
          var login = header && header.querySelector('[data-my-orders-link]');
          if (login) {
            function position() {
              var bounds = header.getBoundingClientRect(), button = login.getBoundingClientRect();
              el.style.top = (button.bottom - bounds.top + 16 - header.clientTop) + 'px';
              el.style.right = -header.clientLeft + 'px';
            }
            position();
            if (comp.__storefrontOrderEl !== el) {
              clearAnchor(comp);
              comp.__storefrontOrderEl = el;
              if (window.ResizeObserver) {
                comp.__storefrontOrderObserver = new ResizeObserver(position);
                comp.__storefrontOrderObserver.observe(header);
                comp.__storefrontOrderObserver.observe(login);
              }
            }
          }
          tracking.setTrackingEl(el);
          if (delivered && el.isConnected !== false && comp.__storefrontOrderExpiryTimer == null) {
            comp.__storefrontOrderExpiryTimer = setTimeout(function () {
              comp.__storefrontOrderExpiryTimer = null;
              if (el.isConnected !== false && comp.__trackingIdentity === identity) {
                comp.setState({storefrontOrderTick: Date.now()});
              }
            }, Math.max(0, expiresAt - Date.now()));
          }
        }
      }
    });
  }
  function install(Component, suffix) {
    var render = Component.prototype.renderVals;
    Component.prototype.renderVals = function () {return values(this, render.call(this), suffix);};
    var unmount = Component.prototype.componentWillUnmount;
    Component.prototype.componentWillUnmount = function () {
      window.OrderTracking.stop(this);
      clearExpiry(this);
      clearAnchor(this);
      if (unmount) unmount.call(this);
    };
  }
  window.StorefrontOrder = {install: install};
})();
