const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function storefront(width = 390, options = {}) {
  const storage = new Map(), pending = new Map();
  if (options.hotelId) storage.set('uslugi-chain-next-hotel',options.hotelId);
  let nextTimer = 0;
  const document = { body: { dataset: { page: options.page || 'main', device: 'desktop' }, style: {} }, activeElement: null,
    dialogs: [], nodes: {}, querySelectorAll() { return this.dialogs; }, querySelector(selector) { return this.nodes[selector] || null; }, addEventListener() {}, removeEventListener() {} };
  const context = vm.createContext({ Date, Intl, URL, URLSearchParams, innerWidth: width, document,
    location: { search: '?ab=off&pop=1', href: 'http://127.0.0.1:3010/chain/next/MainDesktop.html?ab=off&pop=1', assign(value) { this.destination = value; } },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key,value) => storage.set(key,value) },
    addEventListener() {}, scrollTo() {}, ChainVersion: { networkEnabled: options.network !== false, toggle() {}, toggleNetwork() {} },
    DC: { DCLogic: class { constructor() { this.state = {}; } setState(patch) { Object.assign(this.state,patch); } } },
    setTimeout(fn) { const id = ++nextTimer; pending.set(id,fn); return id; }, clearTimeout(id) { pending.delete(id); }
  });
  context.window = context;
  for (const file of ['catalog.js','locale-data.js','storefront.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'../chain/next',file),'utf8'),context);
  if (!options.initial && context.Legacy.state.localeOpen === 'hotel') context.Legacy.close();
  return { app: context, view: () => new context.LegacyComponent().renderVals(), flush() { for (const [id,fn] of [...pending]) { pending.delete(id); fn(); } } };
}

test('analytics notice opens on every baseline page and both choices dismiss only the current view', () => {
  for (const page of ['main', 'service', 'cart', 'success']) {
    for (const action of ['acceptAnalytics', 'declineAnalytics']) {
      const {app, view} = storefront(390, {page, network: false});
      assert.equal(view().analyticsOpen, true, page + ' initially shows the notice');
      view()[action]();
      assert.equal(view().analyticsOpen, false);
      assert.equal(app.Legacy.state.analyticsConsent, action === 'acceptAnalytics');
      app.Legacy.set({live: 'Обновление корзины'});
      assert.equal(view().analyticsOpen, false, 'ordinary updates do not reopen the notice');
      assert.equal(storefront(390, {page, network: false}).view().analyticsOpen, true, 'a new page shows it again');
    }
  }
});

test('main starts with the hotel picker over the loaded catalog, including for a remembered hotel', () => {
  const { app, view } = storefront(390,{ initial: true, hotelId: '3' });
  assert.equal(app.Legacy.state.localeOpen,'hotel');
  assert.equal(app.Legacy.state.hotelId,'3');
  assert.equal(view().skeletonVisible,false);
  assert.equal(view().catalogVisible,true);
  assert.equal(view().storefrontReady,true);
  assert.equal(view().backgroundInert,true);
  assert.equal(view().storefrontBusy,'false');
  assert.equal(view().cards.length,4);
});

test('the YES hotel picker keeps the supplied hotels and adds four demo hotels in each new city', () => {
  for (const width of [390, 834, 1440]) {
    const {view} = storefront(width, {initial: true});
    const groups = Array.from(view().hotelGroups || [], city => ({
      name: city.name,
      hotels: Array.from(city.hotels, hotel => [hotel.label, hotel.description])
    }));
    assert.deepEqual(groups.slice(0, 2), [
      {name: 'Санкт-Петербург', hotels: [
        ['Marata', 'Исторический центр Санкт-Петербурга'],
        ['Hoshimina', 'Шаговая доступность от метро']
      ]},
      {name: 'Москва', hotels: [
        ['Mitino', 'Рядом МВЦ Крокус Экспо'],
        ['Botanica', 'Рядом ВДНХ и Ботанический сад'],
        ['Technopark', 'Напротив парка развлечений «Остров мечты»']
      ]}
    ]);
    assert.deepEqual(groups.slice(2).map(city => [city.name, city.hotels.length]), [
      ['Нижний Новгород', 4], ['Казань', 4], ['Новосибирск', 4]
    ]);
    const options = view().hotelGroups.flatMap(city => city.hotels);
    assert.equal(new Set(options.map(hotel => hotel.id)).size, 17);
    assert.ok(options.every(hotel => hotel.label && hotel.description));
  }
});

test('the fifth YES hotel can be confirmed and an unconfirmed city change is discarded', () => {
  const {app, view} = storefront(834, {initial: true});
  const technopark = view().localeOptions.find(hotel => hotel.label === 'Technopark');
  assert.ok(technopark, 'Technopark must be selectable');
  technopark.pick();
  assert.equal(view().hotelText, 'Отель сети');
  assert.equal(view().hotelConfirmDisabled, false);
  view().confirmHotel();
  assert.equal(view().hotelText, 'Technopark');
  assert.equal(app.localStorage.getItem('uslugi-chain-next-hotel'), '5');
  view().openHotel();
  assert.equal(view().hotelGroups[1].hotels.find(hotel => hotel.label === 'Technopark').checked, 'true');
  view().hotelGroups[0].hotels[0].pick();
  app.Legacy.close();
  assert.equal(view().hotelText, 'Technopark');
  view().openHotel();
  assert.equal(view().localeOptions.find(hotel => hotel.label === 'Technopark').checked, 'true');
  assert.equal(view().localeOptions.find(hotel => hotel.label === 'Marata').checked, 'false');
});

test('only the startup hotel picker blurs the loaded storefront, including while choosing an option', () => {
  for (const width of [390, 834, 1440]) {
    const {view} = storefront(width, {initial: true, hotelId: '1'});
    assert.equal(view().hotelPickerBackdropClass, 'legacy-overlay--initial-hotel');
    view().localeOptions.find(option => option.label === 'Hoshimina').pick();
    assert.equal(view().hotelPickerBackdropClass, 'legacy-overlay--initial-hotel');
    assert.equal(view().catalogVisible, true);
    view().confirmHotel();
    assert.equal(view().hotelPickerBackdropClass, '');
    view().openHotel();
    assert.equal(view().localeOpen, true);
    assert.equal(view().hotelPickerBackdropClass, '');
  }
});

test('dismissing the startup picker removes blur for every later hotel opening', () => {
  const {app, view} = storefront(834, {initial: true});
  const backdrop = {};
  view().overlayClick({target: backdrop, currentTarget: backdrop});
  assert.equal(view().hotelPickerBackdropClass, '');
  view().openHotel();
  assert.equal(view().hotelPickerBackdropClass, '');
  app.Legacy.close();
  view().openLanguage();
  assert.equal(view().hotelPickerBackdropClass, '');
  app.Legacy.close();
  view().openCurrency();
  assert.equal(view().hotelPickerBackdropClass, '');
});

test('baseline single-hotel mode skips the initial hotel picker and retains the catalog', () => {
  const {app, view} = storefront(390, {initial: true, network: false});
  assert.equal(app.Legacy.state.localeOpen, '');
  assert.equal(view().networkEnabled, false);
  assert.equal(view().catalogVisible, true);
  assert.equal(view().hotelPickerBackdropClass, '');
  view().openHotel();
  assert.equal(app.Legacy.state.localeOpen, '');
});

test('confirming a hotel and reopening the picker keep the loaded catalog background', () => {
  const { app, view } = storefront(390,{ initial: true });
  assert.equal(view().hotelConfirmDisabled,true);
  view().localeOptions.find(option => option.label === 'Hoshimina').pick();
  assert.equal(app.localStorage.getItem('uslugi-chain-next-hotel'),null);
  assert.equal(view().hotelText,'Отель сети');
  assert.equal(view().localeOpen,true);
  assert.equal(view().skeletonVisible,false);
  assert.equal(view().catalogVisible,true);
  assert.equal(view().localeOptions.find(option => option.label === 'Hoshimina').checked,'true');
  assert.equal(view().hotelConfirmDisabled,false);
  view().confirmHotel();
  assert.equal(app.localStorage.getItem('uslugi-chain-next-hotel'),'2');
  assert.equal(view().localeOpen,false);
  assert.equal(view().skeletonVisible,false);
  assert.equal(view().catalogVisible,true);
  view().openHotel();
  assert.equal(view().localeOpen,true);
  assert.equal(view().skeletonVisible,false);
  assert.equal(view().catalogVisible,true);
});

test('dismissing a hotel draft preserves the confirmed hotel and restores its highlight on reopen', () => {
  const { app, view } = storefront(390,{ hotelId: '1' });
  view().openHotel();
  view().localeOptions.find(option => option.label === 'Mitino').pick();
  assert.equal(view().hotelText,'Marata');
  app.Legacy.close();
  assert.equal(app.localStorage.getItem('uslugi-chain-next-hotel'),'1');
  view().openHotel();
  assert.equal(view().localeOptions.find(option => option.label === 'Marata').checked,'true');
  assert.equal(view().localeOptions.find(option => option.label === 'Mitino').checked,'false');
  view().confirmHotel();
  assert.equal(view().localeOpen,false);
  assert.equal(view().hotelText,'Marata');
});

test('an empty or invalid hotel choice cannot be confirmed', () => {
  for (const hotelId of ['', 'missing']) {
    const { app, view } = storefront(390,{ initial: true, hotelId });
    assert.equal(view().hotelConfirmDisabled,true);
    view().confirmHotel();
    assert.equal(view().localeOpen,true);
    assert.equal(view().skeletonVisible,false);
    assert.equal(view().catalogVisible,true);
    assert.equal(app.Legacy.state.hotelId,hotelId);
  }
});

test('dismissing the initial hotel picker keeps the catalog and focuses the hotel button', () => {
  const harness = storefront(390,{ initial: true }), { app, view } = harness, doc = app.document;
  const hotel = { isConnected: true, focus() { doc.activeElement = hotel; } };
  const modal = { contains(node) { return node === modal; }, focus() { doc.activeElement = modal; } };
  doc.dialogs = [modal]; app.Legacy.syncFocus(); harness.flush();
  doc.nodes['.legacy-header__hotel'] = hotel;
  app.Legacy.close(); doc.dialogs = []; app.Legacy.syncFocus(); harness.flush();
  assert.equal(view().skeletonVisible,false);
  assert.equal(view().catalogVisible,true);
  assert.equal(doc.activeElement,hotel);
});

test('service, cart and confirmation deep links do not auto-open the hotel picker', () => {
  for (const page of ['service','cart','success']) {
    const { app, view } = storefront(390,{ initial: true, page });
    new app.LegacyRoot().componentDidMount();
    assert.equal(view().skeletonVisible,false,page);
    assert.equal(view().storefrontReady,true,page);
    assert.equal(app.Legacy.state.localeOpen,'',page);
    assert.equal(view().hotelPickerBackdropClass,'',page);
    assert.equal(app.Legacy.state.dialog,page === 'success' ? '' : page,page);
  }
});

test('mobile date arrows advance by the six visible days without skipping a week', () => {
  const { app, view } = storefront();
  app.Legacy.openService('billiards');
  const first = view().days[0].value;
  view().dateNext();
  assert.equal(view().days[0].value, app.Legacy.plusDays(first,6));
  view().dateNext();
  view().datePrev();
  assert.equal(view().days[0].value, app.Legacy.plusDays(first,6));
});

test('desktop date arrows keep the twelve-day page size', () => {
  const { app, view } = storefront(1440);
  app.Legacy.openService('billiards');
  const first = view().days[0].value;
  view().dateNext();
  assert.equal(view().days[0].value, app.Legacy.plusDays(first,12));
});

test('closing a nested guest form and cart restores the original cart opener', () => {
  const harness = storefront(), { app } = harness, doc = app.document;
  function element(children = []) {
    const node = { isConnected: true, contains(other) { return children.includes(other); }, focus() { doc.activeElement = node; } };
    return node;
  }
  const opener = element(), guestOpener = element(), cart = element([guestOpener]), guest = element();
  doc.activeElement = opener;
  app.Legacy.openCart(); doc.dialogs = [cart]; app.Legacy.syncFocus(); harness.flush();
  doc.activeElement = guestOpener;
  app.Legacy.openGuest(); doc.dialogs = [cart,guest]; app.Legacy.syncFocus(); harness.flush();
  app.Legacy.close(); doc.dialogs = [cart]; app.Legacy.syncFocus(); harness.flush();
  assert.equal(doc.activeElement,guestOpener);
  app.Legacy.close(); doc.dialogs = []; guestOpener.isConnected = false; doc.activeElement = doc.body;
  app.Legacy.syncFocus(); harness.flush();
  assert.equal(doc.activeElement,opener);
});

test('checkout navigates to the matching confirmation route and keeps comparison parameters', () => {
  const { app } = storefront();
  app.CAT.cart.add('billiards','15:00',1,'2026-12-03');
  app.Legacy.state.guest = { name: 'Тест', surname: 'Тестов' };
  app.Legacy.checkout();
  const url = new URL(app.location.destination);
  assert.equal(url.pathname,'/chain/next/SuccessDesktop.html');
  assert.equal(url.searchParams.get('ab'),'off');
  assert.equal(url.searchParams.get('pop'),'1');
  assert.equal(app.CAT.cart.lastOrder().total,2000);
});

test('a dialog keeps focus when the focused cart line is removed', () => {
  const harness = storefront(), { app } = harness, doc = app.document;
  const cart = { contains(node) { return node === cart; }, focus() { doc.activeElement = cart; } };
  app.Legacy.openCart(); doc.dialogs = [cart]; app.Legacy.syncFocus(); harness.flush();
  doc.activeElement = doc.body;
  app.Legacy.syncFocus(); harness.flush();
  assert.equal(doc.activeElement,cart);
});

test('tariff row amounts follow the guest counters and match the service total', () => {
  const { app, view } = storefront();
  const number = value => Number(value.replace(/\s/g,''));
  app.Legacy.openService('aqua-zone');
  view().slots[0].pick();
  assert.deepEqual(Array.from(view().counters, counter => number(counter.amount)),[0,0]);
  view().counters[0].increase();
  view().counters[0].increase();
  view().counters[1].increase();
  assert.deepEqual(Array.from(view().counters, counter => number(counter.amount)),[4000,1000]);
  assert.equal(view().counters.reduce((total,counter) => total + number(counter.amount),0),number(view().serviceAmount));
  view().counters[0].decrease();
  assert.deepEqual(Array.from(view().counters, counter => number(counter.amount)),[2000,1000]);
});
