const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../chain');
const template = fs.readFileSync(path.join(root, 'order-tracking.template.html'), 'utf8').trim();
for (const suffix of ['', 'Tablet', 'Desktop']) {
  const file = path.join(root, 'Success' + suffix + '.html');
  let html = fs.readFileSync(file, 'utf8');
  const block = '<!-- order-tracking:start -->\n' + template + '\n<!-- order-tracking:end -->';
  if (html.includes('<!-- order-tracking:start -->')) {
    html = html.replace(/<!-- order-tracking:start -->[\s\S]*?<!-- order-tracking:end -->/, block);
  } else {
    const marker = suffix ? '<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));' : '<sc-if value="{{isDone}}" hint-placeholder-val="{{ true }}"><section aria-label="Заказчик"';
    const index = html.indexOf(marker);
    if (index < 0) throw Error('Missing confirmation insertion point: ' + file);
    html = html.slice(0, index) + block + '\n' + html.slice(index);
  }
  if (!html.includes('href="order-tracking.css')) html = html.replace('</head>', '<link rel="stylesheet" href="order-tracking.css?v=1">\n</head>');
  if (!html.includes('src="order-tracking.js')) html = html.replace('<script src="dc-runtime.js">', '<script src="order-tracking.js?v=1"></script>\n<script src="dc-runtime.js">');
  html = html.replace(/order-tracking\.(css|js)\?v=[^"\s]+/g, 'order-tracking.$1?v=storefront-widget4');
  html = html.replace(/order-tracking\.js\?v=[^"\s]+/g, 'order-tracking.js?v=rating-expiry5');
  html = html.replace('return { ...v, ...this.payVals(v) };', 'const out = { ...v, ...this.payVals(v) };\nreturn window.OrderTracking ? OrderTracking.values(this, out) : out;');
  if (!html.includes('OrderTracking.stop(this)')) html = html.replace('payVals(v) {', 'componentWillUnmount() { if (window.OrderTracking) OrderTracking.stop(this); }\npayVals(v) {');
  fs.writeFileSync(file, html);
}
