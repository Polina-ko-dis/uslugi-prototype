const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../chain');
const template = fs.readFileSync(path.join(root, 'remaining-cart.template.html'), 'utf8').trim();
for (const suffix of ['', 'Tablet', 'Desktop']) {
  const file = path.join(root, 'Success' + suffix + '.html');
  let html = fs.readFileSync(file, 'utf8');
  const block = '<!-- remaining-cart:start -->\n' + template + '\n<!-- remaining-cart:end -->';
  if (html.includes('<!-- remaining-cart:start -->')) html = html.replace(/<!-- remaining-cart:start -->[\s\S]*?<!-- remaining-cart:end -->/, block);
  else {
    const marker = /<div style="display: flex; gap: [68]px">/;
    if (!marker.test(html)) throw Error('Missing header actions in ' + file);
    html = html.replace(marker, '$&\n' + block);
  }
  if (!html.includes('href="remaining-cart.css')) html = html.replace('</head>', '<link rel="stylesheet" href="remaining-cart.css?v=1">\n</head>');
  if (!html.includes('src="remaining-cart.js')) html = html.replace('<script src="dc-runtime.js">', '<script src="remaining-cart.js?v=1"></script>\n<script src="dc-runtime.js">');
  html = html.replace(/remaining-cart\.(css|js)\?v=[^"\s]+/g, 'remaining-cart.$1?v=responsive-cart7');
  if (!suffix && html.indexOf('<!-- remaining-cart:start -->') < html.indexOf('</header>')) {
    html = html.replace(/<!-- remaining-cart:start -->[\s\S]*?<!-- remaining-cart:end -->\r?\n?/, '');
    html = html.replace('</header>', '</header>\n' + block);
  }
  if (!suffix && !html.includes('confirmation-mobile-scroll')) {
    html = html.replace('<sc-if value="{{ready}}" hint-placeholder-val="{{ true }}">', '<sc-if value="{{ready}}" hint-placeholder-val="{{ true }}">\n<div class="hs confirmation-mobile-scroll">');
    const end = /<\/sc-if>\r?\n<sc-if value="{{loading}}"/;
    if (!end.test(html)) throw Error('Missing mobile scroll closing point');
    html = html.replace(end, '</div>\n</sc-if>\n<sc-if value="{{loading}}"');
  }
  html = html.replace('return window.OrderTracking ? OrderTracking.values(this, out) : out;',
    "const tracked = window.OrderTracking ? OrderTracking.values(this, out) : out;\nreturn window.RemainingCart ? RemainingCart.values(this, tracked, '" + suffix + "') : tracked;");
  if (!html.includes('RemainingCart.destroy(this)')) html = html.replace('componentWillUnmount() {', 'componentWillUnmount() { if (window.RemainingCart) RemainingCart.destroy(this);');
  fs.writeFileSync(file, html);
}
