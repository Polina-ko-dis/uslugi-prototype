/* Local comparison: approved storefront at /chain/, editable copy at /chain/next/. */
(function () {
  'use strict';
  var root = new URL('.', document.currentScript.src);
  var nextRoot = new URL('next/', root);
  var url = new URL(location.href);
  var isNext = url.pathname.indexOf(nextRoot.pathname) === 0;
  var enabled = !isNext;
  var key = 'uslugi-chain-redesign';
  var networkKey = 'uslugi-chain-network';
  var networkEnabled = false;
  try {
    var saved = localStorage.getItem(key);
    if (saved === '0' || saved === '1') enabled = saved === '1';
    networkEnabled = localStorage.getItem(networkKey) === '1';
  } catch (e) {}

  // A refresh starts the demo contact forms over; ordinary navigation keeps them.
  try {
    var navigation = window.performance && window.performance.getEntriesByType('navigation')[0];
    if (enabled && !isNext && navigation && navigation.type === 'reload') {
      var hotel = url.searchParams.get('hotel');
      var hotelKey = networkEnabled && /^[1-4]$/.test(hotel || '') ? '-hotel-' + hotel : '';
      ['uslugi-chain-delivery-v1', 'uslugi-chain-guest-v1'].forEach(function (name) {
        localStorage.removeItem(name + hotelKey);
      });
    }
  } catch (e) {}

  function target(on) {
    var current = new URL(location.href);
    var currentRoot = isNext ? nextRoot : root;
    var page = current.pathname.slice(currentRoot.pathname.length);
    if (on) {
      var suffix = window.innerWidth < 700 ? '' : window.innerWidth < 1180 ? 'Tablet' : 'Desktop';
      page = page.replace(/^(Main|Service|Cart|Success|Orders)(?:Desktop|Tablet)?\.html$/, '$1' + suffix + '.html');
    }
    var result = new URL(page, on ? root : nextRoot);
    result.search = current.search;
    if (!networkEnabled) result.searchParams.delete('hotel');
    result.hash = current.hash;
    return result.href;
  }

  window.ChainVersion = {
    enabled: enabled,
    networkEnabled: networkEnabled,
    redirecting: false,
    toggle: function () {
      try { localStorage.setItem(key, enabled ? '0' : '1'); } catch (e) {}
      location.assign(target(!enabled));
    },
    toggleNetwork: function () {
      networkEnabled = !networkEnabled;
      window.ChainVersion.networkEnabled = networkEnabled;
      try { localStorage.setItem(networkKey, networkEnabled ? '1' : '0'); } catch (e) {}
      var destination = target(enabled);
      if (destination === location.href) location.reload();
      else location.assign(destination);
    }
  };
  function syncLayout() {
    if (window.ChainVersion.redirecting) return;
    var destination = target(enabled);
    if (destination !== location.href) {
      window.ChainVersion.redirecting = true;
      document.documentElement.style.visibility = 'hidden';
      location.replace(destination);
    }
  }
  syncLayout();
  if (enabled && !window.ChainVersion.redirecting) window.addEventListener('resize', syncLayout);
})();
