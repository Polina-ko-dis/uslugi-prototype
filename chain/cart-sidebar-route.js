/* Wide cart deep links use the persistent cart on the storefront. */
(function () {
  'use strict';
  function redirectToSidebar() {
    var version = window.ChainVersion;
    if (!version || version.redirecting || window.innerWidth < 1024) return;
    var url = new URL(location.href);
    if (version.networkEnabled !== false && !/^[1-4]$/.test(url.searchParams.get('hotel') || '')) return;
    var suffix = window.innerWidth >= 1180 ? 'Desktop' : 'Tablet';
    var pathname = url.pathname.replace(/Cart(?:Tablet|Desktop)?\.html$/, 'Main' + suffix + '.html');
    if (pathname === url.pathname) return;
    url.pathname = pathname;
    location.replace(url.href);
  }
  redirectToSidebar();
  window.addEventListener('resize', redirectToSidebar);
})();
