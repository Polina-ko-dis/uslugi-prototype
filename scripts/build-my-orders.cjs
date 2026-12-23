/* Account receipt reuses confirmation state, payment and feedback controls. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../chain');
const form = fs.readFileSync(path.join(root, 'my-orders.template.html'), 'utf8').trim();
const guest = fs.readFileSync(path.join(root, 'my-orders-guest.template.html'), 'utf8').trim();
const titlebar = fs.readFileSync(path.join(root, 'my-orders-title.template.html'), 'utf8').trim();
const orderTemplate = fs.readFileSync(path.join(root, 'my-orders-order.template.html'), 'utf8').trim();
const savedRating = fs.readFileSync(path.join(root, 'my-orders-rating-saved.template.html'), 'utf8').trim();
const feedbackPopup = fs.readFileSync(path.join(root, 'my-orders-feedback.template.html'), 'utf8').trim();
const ratingTitle = '<h3 class="order-rating__title">Как вам заказ?</h3><p class="order-rating__hint">Оцените блюда и доставку</p>';
const tracking = fs.readFileSync(path.join(root, 'order-tracking.template.html'), 'utf8').trim()
  .replace(/<div class="order-tracking__heading">[\s\S]*?(?=<ol class="order-tracking__timeline")/, '<div class="my-orders-order__timeline"><sc-if value="{{trackingHint}}"><p class="order-tracking__hint">{{trackingHint}}</p></sc-if>\n')
  .replace('</ol>', '</ol>\n</div>')
  .replace(ratingTitle, '<div class="my-orders-rating__row"><div>' + ratingTitle + '</div>')
  .replace('</div>\n<sc-if value="{{feedbackCommentOn}}">', '</div></div>\n<sc-if value="{{feedbackCommentOn}}">')
  .replace(/<sc-if value="\{\{feedbackThanks\}\}">[\s\S]*?<\/sc-if>/, '')
  .replace('<div class="order-rating__stars"', '<div ref="{{setOrdersRatingStars}}" class="order-rating__stars"')
  .replace('<h3 class="order-rating__title">Как вам заказ?</h3>', '<h4 class="order-rating__title">Как вам заказ?</h4>');
function orderBody(source) {
  function section(label, className) {
    const block = source.match(new RegExp('<section aria-label="' + label + '"[\\s\\S]*?<\\/section>'));
    if (!block) throw Error('Missing receipt section: ' + label);
    return block[0].replace(/^<section\b[^>]*>/, '<section class="' + className + '" aria-label="' + label + '">')
      .replace(new RegExp('<(span|div) style="[^"]*">' + label + '<\\/\\1>'), '<h4 class="my-orders-order__subheading">' + label + '</h4>');
  }
  const body = orderTemplate.replace('<!-- tracking -->', tracking)
    .replace('<!-- saved-rating -->', savedRating)
    .replace('<!-- feedback-popup -->', feedbackPopup)
    .replace('<!-- payment -->', section('Оплата', 'my-orders-order__payment'))
    .replace('<!-- items -->', section('Состав заказа', 'my-orders-order__items'))
    .replaceAll('order-feedback-comment', '{{ordersFeedbackInputId}}')
    .replaceAll('order-feedback-error', '{{ordersFeedbackErrorId}}');
  const scoped = body.replace(/\{\{([\w.]+)\}\}/g, (binding, name) =>
    ['l', 'property', 'step', 'star', 'item'].includes(name.split('.')[0]) ? binding : '{{receipt.' + name + '}}');
  return '<section class="{{ordersListClass}}" aria-label="Заказы" aria-labelledby="{{ordersListLabelledBy}}" style="{{ordersStyle}}"><sc-if value="{{ordersMultipleOn}}"><h2 id="orders-list-title">Ваши заказы</h2></sc-if>\n<sc-for list="{{ordersCards}}" as="receipt">\n' + scoped + '\n</sc-for></section>';
}
function replaceContent(html, pattern, body) {
  const opening = pattern.exec(html);
  if (!opening) throw Error('Missing receipt content container');
  const name = opening[0].startsWith('<main') ? 'main' : 'div';
  const tags = new RegExp('<\\/?' + name + '\\b[^>]*>', 'g');
  tags.lastIndex = opening.index + opening[0].length;
  let depth = 1, match;
  while ((match = tags.exec(html))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (!depth) return html.slice(0, opening.index) + opening[0].replace(/^<(main|div)\b/, '<$1 class="my-orders-receipt__content"') + '\n' + guest + '\n' + body + '\n' + html.slice(match.index);
  }
  throw Error('Unclosed receipt content container');
}
function wireAccount(html) {
  html = html.replace(/<a\b[^>]*href="#login"[^>]*>[\s\S]*?<\/a>/, old => {
    let updated = old.replace('href="#login"', 'href="{{myOrdersHref}}"').replace(/>Войти<\/a>/, '></a>');
    updated = updated.includes('class="') ? updated.replace('class="', 'class="my-orders-account ') : updated.replace('<a ', '<a class="my-orders-account" ');
    return updated.replace('<a ', '<a aria-label="Мои заказы" title="Мои заказы" data-my-orders-link="1" ');
  });
  if (!html.includes('href="my-orders.css')) html = html.replace('</head>', '<link rel="stylesheet" href="my-orders.css?v=1">\n</head>');
  return html.replace(/my-orders\.css\?v=[^"\s]+/g, 'my-orders.css?v=grouped-surface1')
    .replace(/remaining-cart\.css\?v=[^"\s]+/g, 'remaining-cart.css?v=compact-orders1')
    .replace(/catalog\.js\?v=[^"\s]+/g, 'catalog.js?v=guest-phone1')
    .replace(/proto-logic\.js\?v=[^"\s]+/g, 'proto-logic.js?v=order-history1')
    .replace(/chain-landing\.js\?v=[^"\s]+/g, 'chain-landing.js?v=my-orders2')
    .replace(/chain-version\.js\?v=[^"\s]+/g, 'chain-version.js?v=my-orders2')
    .replace(/order-tracking\.js\?v=[^"\s]+/g, 'order-tracking.js?v=feedback-popup1')
    .replace(/storefront-order\.js\?v=[^"\s]+/g, 'storefront-order.js?v=my-orders2');
}
for (const suffix of ['', 'Tablet', 'Desktop']) {
  for (const page of ['Main', 'Service', 'Cart', 'Success']) {
    const file = path.join(root, page + suffix + '.html');
    let html = wireAccount(fs.readFileSync(file, 'utf8'));
    html = html.replace(/<script src="my-orders\.js[^>]*><\/script>\s*/g, '')
      .replace(/\nif \(window.MyOrders\) MyOrders.install\(Component, "(?:Tablet|Desktop)?"\);/, '');
    fs.writeFileSync(file, html);
  }
  const source = fs.readFileSync(path.join(root, 'Success' + suffix + '.html'), 'utf8');
  const name = 'Orders' + suffix;
  let html = source.replaceAll('data-dc="Success' + suffix + '"', 'data-dc="' + name + '"')
    .replace('DC.boot("Success' + suffix + '")', 'DC.boot("' + name + '")')
    .replace(/<title>.*?<\/title>/, '<title>Личный кабинет</title>');
  if (!html.includes('href="cart-delivery.css')) html = html.replace('</head>', '<link rel="stylesheet" href="cart-delivery.css?v=7">\n</head>');
  if (!html.includes('href="dialog-controls.css')) html = html.replace('</head>', '<link rel="stylesheet" href="dialog-controls.css?v=1">\n</head>');
  const open = '<template data-dc="' + name + '">';
  const start = html.indexOf(open) + open.length, end = html.indexOf('</template>', start);
  let receipt = html.slice(start, end).trim();
  receipt = receipt.replace('<div data-analytics-page="1"', '<div class="my-orders-receipt" data-analytics-page="1"')
    .replace('<header ', '<header class="my-orders-header" ')
    .replace('border-bottom-left-radius: {{rBlock}}; border-bottom-right-radius: {{rBlock}}', 'border-radius: {{rBlock}}')
    .replace('</header>', '</header>\n' + titlebar);
  const contentStart = suffix ? /<main\b[^>]*>/ : /<div style="flex: 1; padding: 28px 12px 0; display: flex; flex-direction: column; gap: 12px">/;
  receipt = replaceContent(receipt, contentStart, orderBody(source));
  if (!suffix) receipt = receipt.replace(/<sc-if value="\{\{showBack\}\}"[^>]*>[\s\S]*?<\/sc-if>/, '');
  const header = source.slice(source.indexOf('<header'), source.indexOf('</header>') + '</header>'.length)
    .replace(/<!-- remaining-cart:start -->[\s\S]*?<!-- remaining-cart:end -->\s*/, '')
    .replace('<header ', '<header class="my-orders-header" ')
    .replace('border-bottom-left-radius: {{rBlock}}; border-bottom-right-radius: {{rBlock}}', 'border-radius: {{rBlock}}');
  const analytics = (source.match(/<!-- analytics-notice:start -->[\s\S]*?<!-- analytics-notice:end -->/) || [''])[0];
  const login = `<div data-analytics-page="1" class="my-orders-page" style="font-family: {{fontFamily}}; --tx: {{textColor}}; --orders-page-bg: {{pageBg}}; color: var(--tx)">\n${analytics}\n${header}\n${titlebar}\n${form}\n</div>`;
  html = html.slice(0, start) + '\n<div style="display: contents">\n<sc-if value="{{ordersHasOrder}}">\n' + receipt + '\n</sc-if>\n<sc-if value="{{ordersLoginOn}}">\n' + login + '\n</sc-if>\n</div>\n' + html.slice(end);
  const result = `return window.RemainingCart ? RemainingCart.values(this, tracked, '${suffix}') : tracked;`;
  if (!html.includes(result)) throw Error('Missing receipt render result: ' + suffix);
  html = html.replace(result, `const receipt = window.RemainingCart ? RemainingCart.values(this, tracked, '${suffix}') : tracked;\nreturn MyOrders.values(this, receipt, '${suffix}');`);
  html = html.replace('const q = (typeof window', 'const q = this.__ordersOrder ? null : (typeof window')
    .replace("const payment = P.qs.get('payment') || this.props.payment || 'paid';", "const savedOrder = this.__ordersOrder || (window.OrderTracking && OrderTracking.receiptOrder());\nconst payment = savedOrder ? (savedOrder.payment || 'paid') : P.qs.get('payment') || this.props.payment || 'paid';")
    .replace('if (window.OrderTracking) OrderTracking.stop(this);', 'if (window.OrderTracking) OrderTracking.stop(this); if (window.MyOrders) MyOrders.destroy(this);');
  html = html.replace('<script src="dc-runtime.js">', '<script src="my-orders-compact.js?v=1"></script>\n<script src="my-orders.js?v=grouped-surface1"></script>\n<script src="dc-runtime.js">');
  fs.writeFileSync(path.join(root, name + '.html'), '<!-- Generated by scripts/build-my-orders.cjs; account order history. -->\n' + html);
}
