/* Keep room-service dialogs and dish controls shared across responsive home pages. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../chain');
const template = fs.readFileSync(path.join(root, 'room-service-coffee.template.html'), 'utf8');
const dishTemplate = fs.readFileSync(path.join(root, 'room-service-dish.template.html'), 'utf8');
for (const name of ['Main.html', 'MainTablet.html', 'MainDesktop.html']) {
  const file = path.join(root, name);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<!-- coffee-modal:start -->[\s\S]*?<!-- coffee-modal:end -->\s*/, '');
  html = html.replace(/<!-- room-dish-modal:start -->[\s\S]*?<!-- room-dish-modal:end -->\s*/, '');
  html = html.replace('<sc-if value="{{modalOn}}"', template + '\n' + dishTemplate + '\n<sc-if value="{{modalOn}}"');
  html = html.replace(/<link rel="stylesheet" href="room-service-coffee\.css[^\"]*">\s*/, '');
  html = html.replace('</head>', '<link rel="stylesheet" href="room-service-coffee.css?v=nutrition-surface1">\n</head>');
  html = html.replace('value="{{dish.notInCart}}"', 'value="{{dish.showAdd}}"');
  html = html.replace(/(<article class="room-service-dish card" data-room-dish="\{\{dish.id\}\}")[^>]*>/, '$1 data-configurable="{{dish.configurable}}" onClick="{{dish.openCard}}">');
  html = html.replace(/(<button[^>]+data-dish-action="add"[^>]+onClick=")\{\{dish\.inc\}\}/, '$1{{dish.add}}');
  // Keep the photo badge tied to inCart; only replace the counter conditional.
  html = html.replace(/<sc-if value="\{\{dish\.inCart\}\}">(\s*<div class="room-service-dish__added">)/, '<sc-if value="{{dish.showStepper}}">$1');
  html = html.replace(/catalog\.js\?v=[^\"]+/, 'catalog.js?v=dish-details1').replace(/chain-landing\.js\?v=[^\"]+/, 'chain-landing.js?v=dish-footer1');
  fs.writeFileSync(file, html);
}
// Every cart/order page must load the same catalog revision, including cached pages.
for (const name of fs.readdirSync(root).filter(name => /^(Cart|Service|Success)(Desktop|Tablet)?\.html$/.test(name))) {
  const file = path.join(root, name);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/catalog\.js\?v=[^\"]+/, 'catalog.js?v=dish-details1'));
}
require('./build-room-service-page.cjs');
