const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../chain');
const template = fs.readFileSync(path.join(root, 'storefront-order.template.html'), 'utf8').trim();
for (const suffix of ['Tablet', 'Desktop']) {
  const file = path.join(root, 'Main' + suffix + '.html');
  let html = fs.readFileSync(file, 'utf8');
  const block = '<!-- storefront-order:start -->\n' + template + '\n<!-- storefront-order:end -->';
  html = html.replace(/<!-- storefront-order:start -->[\s\S]*?<!-- storefront-order:end -->\s*/, '');
  html = html.replace(/<div class="storefront-order-anchor">(<a href="#login"[\s\S]*?<\/a>)\s*<\/div>/, '$1');
  if (!html.includes('<header class="storefront-header')) throw Error('Missing storefront header in ' + file);
  html = html.replace('</header>', block + '\n</header>');
  if (!html.includes('href="storefront-order.css')) html = html.replace('</head>', '<link rel="stylesheet" href="storefront-order.css?v=1">\n</head>');
  if (!html.includes('src="storefront-order.js')) html = html.replace('<script src="dc-runtime.js">', '<script src="order-tracking.js?v=storefront-widget4"></script>\n<script src="storefront-order.js?v=1"></script>\n<script src="dc-runtime.js">');
  html = html.replace(/storefront-order\.(css|js)\?v=[^"\s]+/g, 'storefront-order.$1?v=compact7');
  html = html.replace(/order-tracking\.js\?v=[^"\s]+/g, 'order-tracking.js?v=rating-expiry5');
  if (!html.includes('StorefrontOrder.install(Component')) {
    const install = 'P.chainMain(Component, "' + suffix + '");';
    if (!html.includes(install)) throw Error('Missing storefront installation in ' + file);
    html = html.replace(install, install + '\nif (window.StorefrontOrder) StorefrontOrder.install(Component, "' + suffix + '");');
  }
  fs.writeFileSync(file, html);
}
for (const suffix of ['', 'Tablet', 'Desktop']) {
  const file = path.join(root, 'Success' + suffix + '.html');
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/proto-logic\.js\?v=[^"\s]+/g, 'proto-logic.js?v=order-widget3');
  fs.writeFileSync(file, html);
}
