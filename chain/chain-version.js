/* Local comparison: approved storefront at /chain/, editable copy at /chain/next/. */
(function () {
  'use strict';
  var root = new URL('.', document.currentScript.src);
  var nextRoot = new URL('next/', root);
  var url = new URL(location.href);
  var isNext = url.pathname.indexOf(nextRoot.pathname) === 0;
  var enabled = !isNext;
  var key = 'uslugi-chain-redesign';
  try {
    var saved = localStorage.getItem(key);
    if (saved === '0' || saved === '1') enabled = saved === '1';
  } catch (e) {}

  function target(on) {
    var currentRoot = isNext ? nextRoot : root;
    var page = url.pathname.slice(currentRoot.pathname.length);
    var result = new URL(page, on ? root : nextRoot);
    result.search = url.search;
    result.hash = url.hash;
    return result.href;
  }

  window.ChainVersion = {
    enabled: enabled,
    redirecting: enabled === isNext,
    toggle: function () {
      try { localStorage.setItem(key, enabled ? '0' : '1'); } catch (e) {}
      location.assign(target(!enabled));
    }
  };
  if (window.ChainVersion.redirecting) {
    document.documentElement.style.visibility = 'hidden';
    location.replace(target(enabled));
  }
})();
