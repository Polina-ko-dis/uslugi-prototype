/* Isolated hotel-picker comparison: /chain/radio/ always opens the radio variant. */
(function () {
  'use strict';
  var root = new URL('.', document.currentScript.src);
  var redesignRoot = new URL('../', root);
  var networkKey = 'uslugi-chain-network';
  var networkEnabled = true;
  try { networkEnabled = localStorage.getItem(networkKey) !== '0'; } catch (e) {}

  window.ChainVersion = {
    enabled: false,
    networkEnabled: networkEnabled,
    redirecting: false,
    toggle: function () {
      var current = new URL(location.href);
      var page = current.pathname.slice(root.pathname.length);
      var suffix = window.innerWidth < 700 ? '' : window.innerWidth < 1180 ? 'Tablet' : 'Desktop';
      page = page.replace(/^(Main|Service|Cart|Success)(?:Desktop|Tablet)?\.html$/, '$1' + suffix + '.html');
      var destination = new URL(page, redesignRoot);
      destination.search = current.search;
      destination.hash = current.hash;
      if (!networkEnabled) destination.searchParams.delete('hotel');
      try { localStorage.setItem('uslugi-chain-redesign', '1'); } catch (e) {}
      location.assign(destination.href);
    },
    toggleNetwork: function () {
      networkEnabled = !networkEnabled;
      window.ChainVersion.networkEnabled = networkEnabled;
      try { localStorage.setItem(networkKey, networkEnabled ? '1' : '0'); } catch (e) {}
      var destination = new URL(location.href);
      if (!networkEnabled) destination.searchParams.delete('hotel');
      if (destination.href === location.href) location.reload();
      else location.assign(destination.href);
    }
  };
})();
