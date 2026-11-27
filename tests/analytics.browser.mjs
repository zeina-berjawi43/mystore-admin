// Production bundles in headless Chrome. Every BStore network call is mocked locally.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
const evidence = path.resolve('.release-check/analytics'); fs.mkdirSync(evidence, { recursive: true });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const serve = root => http.createServer((req, res) => {
  let file = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
  if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(403).end();
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = fs.existsSync(file + '.html') ? file + '.html' : path.join(root, 'index.html');
  res.setHeader('Content-Type', { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2' }[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).on('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); }).pipe(res);
});
function adminFixture() {
  const token = 'header.' + btoa(JSON.stringify({ exp: 4102444800, sid: 'fixture', role: 'admin' })) + '.signature';
  Object.entries({ accessToken: token, refreshToken: 'fixture', user: JSON.stringify({ _id: 'admin', role: 'admin' }), rememberMe: 'true', isLoggedIn: 'true' }).forEach(([key, value]) => localStorage.setItem(key, value));
  window.analyticsFilters = []; window.followupAllowed = true; window.collectionEnabled = false;
  window.productError = false; window.productEmpty = false;
  window.salesRequests = []; window.priceRequests = []; window.savedProduct = { _id: '507f1f77bcf86cd799439011', name: 'Cost fixture', price: 12, image: 'fixture.png', category: '507f1f77bcf86cd799439012', brand: '507f1f77bcf86cd799439013', availability: true, discount: 0 };
  window.alert = () => {};
  const original = window.fetch;
  window.fetch = async (input, options = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!url.includes('mystore-backend')) return original(input, options);
    const target = new URL(url), route = target.pathname;
    let data = {};
    if (route === '/intelligence/config') data = { reports: { overview: 'Sales & Profit Overview', profitability: 'Product Profitability', recommendations: 'Sales Insights & Recommendations' }, baseClass: { id: 'B', name: 'B-D' }, behavioralEnabled: false, profitActivation: null };
    if (route.startsWith('/intelligence/reports/')) {
      window.salesRequests.push(Object.fromEntries(target.searchParams));
      if (window.salesError) return new Response(JSON.stringify({ message: 'Synthetic sales report error' }), { status: 503 });
      data = { title: 'Product Profitability', columns: ['product', 'revenue', 'knownGrossProfit'], rows: window.salesEmpty ? [] : [{ product: target.searchParams.get('page') === '2' ? 'Second profit product' : 'Cost fixture', revenue: 36, knownGrossProfit: null }], summary: { revenue: 36, knownGrossProfit: null, profitCoverage: null, orders: 3 }, hasNext: target.searchParams.get('page') !== '2', definitions: ['Historical profits unavailable; known profit is not net profit.'] };
    }
    if (route === '/intelligence/pricing' || route === '/intelligence/pricing/floor') {
      // Class price preview (mirrors the server engine: class adjustment, then product discount).
      if (route === '/intelligence/pricing/floor') {
        const b = JSON.parse(options.body), p = Number(b.price), d = Number(b.discount || 0), c = b.cost === '' ? null : Number(b.cost);
        const prices = [['A', 'A-D', -3], ['B', 'B-D', 0], ['C', 'C-D', 10]].map(([id, name, a]) => ({ id, name, price: Math.round(p * (1 + a / 100) * (1 - d / 100) * 100) / 100 }));
        window.floorRequests = (window.floorRequests || 0) + 1;
        return new Response(JSON.stringify({ cost: c, prices, below: c == null ? [] : prices.filter(x => Math.round(x.price * 100) < Math.round(c * 100)) }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      const body = JSON.parse(options.body); window.priceRequests.push(body);
      const field = ['cost', 'markup', 'selling'].find(k => !body.recent.includes(k));
      const c = Number(body.values.cost), m = Number(body.values.markup), s = Number(body.values.selling);
      // Browser fixture simulates the API; exact financial formulas are backend-tested.
      // Mirrors the backend: Cost is never derived, and a final price below cost is flagged.
      if (field === 'cost') return new Response(JSON.stringify({ message: 'Cost is entered manually and is never calculated.' }), { status: 400 });
      const value = field === 'selling' ? c * (1 + m / 100) : ((s - c) / c) * 100, sell = field === 'selling' ? value : s;
      const belowCost = Math.round(sell * 100) < Math.round(c * 100);
      data = { field, value: String(value), belowCost, error: belowCost ? 'Selling price cannot be lower than purchase cost.' : null, baseClass: { id: 'B', name: 'B-D' } };
    }
    if (route === '/products' || route === '/products/admin/all') data = { products: [window.savedProduct] };
    if (route === '/products/507f1f77bcf86cd799439011' && options.method === 'PUT') { Object.assign(window.savedProduct, JSON.parse(options.body)); data = { product: window.savedProduct }; }
    if (route === '/categories') data = { categories: [{ _id: '507f1f77bcf86cd799439012', name: 'Synthetic category' }] };
    if (route === '/brands') data = { brands: [{ _id: '507f1f77bcf86cd799439013', name: 'Synthetic brand' }] };
    if (route === '/analytics/funnel') data = { available: true, stages: ['discovery', 'interest', 'cart', 'checkout', 'order'].map((name, i) => ({ name, customers: i < 2 ? 2 : 1 })), definition: 'Same authenticated discovery cohort; subsequent persisted order outcomes.' };
    if (route === '/analytics/product-options') data = { departments: [], categories: [], brands: [], classes: [{ id: 'B', name: 'B-D' }, { id: 'C', name: 'C-D' }] };
    if (route === '/analytics/products') {
      if (window.productError) return new Response(JSON.stringify({ message: 'Synthetic report unavailable' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      data = { coverage: { status: 'unavailable', firstObservedAt: null, note: 'Historical browsing is unknown.' }, thresholds: { minViewers: 20, minCartActors: 5, minOrders: 3, minPriceViewers: 25 }, definitions: ['Orders use persisted effective prices.'], nextCursor: target.searchParams.has('productCursor') ? null : 'next-products', products: window.productEmpty ? [] : [{ id: target.searchParams.has('productCursor') ? 'second-product' : 'fixture-product', name: target.searchParams.has('productCursor') ? 'Fixture Second Product' : 'Fixture Product', department: { name: 'Food' }, category: { name: 'Grocery' }, brand: { name: 'Fixture brand' }, available: true, currentPrices: { B: { name: 'B-D', amount: 9 }, C: { name: 'C-D', amount: 10.8 } }, views: null, impressions: null, viewers: null, adds: null, removes: null, cartActors: null, savedCarts: 2, orders: 3, units: 6, merchandiseValue: 54, lastOrderAt: new Date().toISOString(), classification: { labels: [], explanations: [] } }] };
    }
    if (route.endsWith('/price-evidence')) data = { buckets: [], hypothesis: null, facts: 'No approved price snapshots.', calculation: 'Same-product class cohorts.', limitations: 'Historical displayed prices remain unknown.', investigation: 'Collect sufficient approved observations.' };
    if (route === '/analytics/carts') data = { available: false, note: 'No observed cycles. Saved carts alone do not establish abandonment.' };
    if (route === '/auth/refresh-token') data = { accessToken: token };
    if (route === '/analytics/summary') {
      window.analyticsFilters.push(Object.fromEntries(target.searchParams));
      data = { timeZone: 'Asia/Beirut', generatedAt: new Date().toISOString(), followupAllowed: window.followupAllowed,
        collection: { enabled: window.collectionEnabled, retentionDays: 90, campaignIds: ['wholesale-campaign'], lastReconciledAt: null },
        registrations: { requested: 6, pending: 2, verifiedNow: 4, completedInPeriod: 4, neverOrdered: 3, eligible7: 4, converted7: 2, eligible30: 2, converted30: 1, verifiedWithoutTimestamp: 1 },
        orders: { placed: 3, first: 2, repeat: 1, deliveredNow: 1, unknownPlatform: 2, unknownBuyer: 0 },
        activity: { events: ['product_list_viewed', 'product_viewed', 'cart_item_added', 'checkout_started', 'order_created'].map(_id => ({ _id, customers: 2, events: 3 })), flowConversion: [{ started: 2, converted: 1 }], active: [{ count: 4 }], sessions: [{ count: 8 }], anonymous: [{ count: 3 }], campaigns: [], failures: [{ _id: { reason: 'MINIMUM_CHECKOUT_NOT_REACHED', source: 'client', stage: 'cart' }, count: 3 }] },
        limitations: ['Historical browsing remains unknown.', 'Placed orders are not payment confirmation.'] };
    }
    if (route === '/analytics/follow-up') {
      data = { customers: [{ id: target.searchParams.has('cursor') ? '26' : '1', name: target.searchParams.has('cursor') ? 'Fixture Second Page' : 'Fixture Wholesale', phone: '71000000', registeredAt: new Date().toISOString(), verified: false, verifiedAt: null, group: 'wholesale', platform: 'android', orders: { count: 0 }, activity: { lastActivity: new Date().toISOString(), viewedProducts: 1, addedToCart: 1 }, savedCart: { lines: 2, units: 4, updatedAt: new Date().toISOString() }, lastBlock: { reason: 'MINIMUM_CHECKOUT_NOT_REACHED', at: new Date().toISOString() } }], nextCursor: target.searchParams.has('cursor') ? null : 'fixture-cursor', note: 'Restricted customer summary. No outreach permission is inferred.' };
    }
    return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}
function customerFixture() {
  window.analyticsCalls = []; window.recordedEvents = []; const original = window.fetch;
  window.fetch = async (input, options = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!url.includes('mystore-backend')) return original(input, options);
    const route = new URL(url).pathname, body = options.body ? JSON.parse(options.body) : {};
    let data = {}, status = 200;
    if (route.startsWith('/analytics/')) window.analyticsCalls.push(route);
    if (route === '/analytics/config') data = { enabled: !location.search.includes('analytics-disabled'), policyVersion: 'browser-notice-v1', retentionDays: 90, campaignIds: ['wholesale-campaign'], notice: 'Optional activity measurement. No search text or form contents are collected.' };
    if (route === '/analytics/consent') data = { consentToken: 'local-browser-receipt', validUntil: new Date(Date.now() + 86400000).toISOString(), policyVersion: 'browser-notice-v1' };
    if (route === '/analytics/events') { window.recordedEvents.push(...body.events); status = 202; data = { accepted: body.events.length }; }
    if (route === '/analytics/withdraw') data = { withdrawn: true };
    if (route === '/products') data = { products: [{ _id: '507f1f77bcf86cd799439011', name: 'Test grocery', image: '', availability: true }] };
    if (route === '/products/507f1f77bcf86cd799439011') data = { _id: '507f1f77bcf86cd799439011', name: 'Test grocery', image: '', availability: true };
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  };
}
const admin = serve(path.resolve('dist')), customer = serve(path.resolve('../mystore/.analytics-check/web'));
let chrome, socket;
try {
  await Promise.all([admin, customer].map(server => new Promise(resolve => server.listen(0, '127.0.0.1', resolve))));
  const profile = fs.mkdtempSync(path.join(evidence, 'chrome-'));
  chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let tabs;
  for (let i = 0; i < 60; i++) { try { const port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); break; } catch { await wait(200); } }
  assert.ok(tabs?.some(tab => tab.type === 'page'), 'Chrome started');
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let id = 0; const callbacks = new Map(), errors = [];
  socket.addEventListener('message', event => { const message = JSON.parse(event.data); if (message.id) { const callback = callbacks.get(message.id); callbacks.delete(message.id); message.error ? callback.reject(Error(JSON.stringify(message.error))) : callback.resolve(message.result); } else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails); });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const key = ++id; callbacks.set(key, { resolve, reject }); socket.send(JSON.stringify({ id: key, method, params })); });
  const evaluate = async expression => { const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails)); return result.result.value; };
  const until = async expression => { for (let i = 0; i < 150; i++) { if (await evaluate(`Boolean(${expression})`)) return; await wait(100); } throw Error('Timed out: ' + expression + '\n' + await evaluate('document.body.innerText')); };
  const click = text => evaluate(`Array.from(document.querySelectorAll('button')).find(node => node.textContent === ${JSON.stringify(text)}).click()`);
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + adminFixture.toString() + ')()' });
  await send('Page.navigate', { url: `http://127.0.0.1:${admin.address().port}/customer-analytics` });
  await until(`document.querySelectorAll('.ca-metric').length === 8`);
  assert.equal(await evaluate('window.analyticsFilters[0].group'), 'all');
  assert.ok(await evaluate(`document.body.innerText.includes('Website behavioral analytics is off') && document.body.innerText.includes('Registration cohort') && document.body.innerText.includes('Sales activity') && document.body.innerText.includes('50.0%') && document.body.innerText.includes('Below the minimum order')`));
  await evaluate(`const select=Array.from(document.querySelectorAll('.ca-filters label')).find(node=>node.textContent.includes('Customer group')).querySelector('select'); select.value='retail'; select.dispatchEvent(new Event('change',{bubbles:true}));`); await click('Apply filters');
  await until(`window.analyticsFilters.at(-1).group === 'retail' && document.querySelectorAll('.ca-metric').length === 8`);
  await click('Customer follow-up'); await until(`document.body.innerText.includes('Fixture Wholesale')`);
  assert.ok(await evaluate(`document.body.innerText.includes('Pending verification') && document.body.innerText.includes('2 lines') && !document.body.innerText.includes('Synthetic address')`));
  await click('Next'); await until(`document.body.innerText.includes('Fixture Second Page')`); await click('Previous'); await until(`document.body.innerText.includes('Fixture Wholesale')`);
  await click('Conversion overview');
  await until(`document.querySelector('[role="tab"][aria-selected="true"]').textContent === 'Conversion overview' && document.querySelectorAll('.ca-metric').length === 8`);
  const desktop = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(evidence, 'admin-desktop.png'), Buffer.from(desktop.data, 'base64'));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate('document.documentElement.scrollWidth <= 410'), true, 'Mobile layout fits viewport');
  const mobile = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(evidence, 'admin-mobile.png'), Buffer.from(mobile.data, 'base64'));
  await evaluate('window.followupAllowed=false'); await click('Refresh'); await until(`!document.querySelector('.ca-header button').disabled`); await click('Customer follow-up');
  await until(`document.body.innerText.includes('requires explicit staff permission')`);
  await click('Product Performance'); await until(`document.body.innerText.includes('Fixture Product')`);
  assert.ok(await evaluate(`document.body.innerText.includes('Unavailable') && document.body.innerText.includes('$54.00') && !document.body.innerText.includes('B-D: $9.00')`), 'class prices are in details, not the main table');
  await click('Details'); await until(`document.body.innerText.includes('B-D: $9.00') && document.body.innerText.includes('not proof of abandonment')`);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= 410'), true, 'Product table scrolls within mobile viewport');
  await click('Price evidence'); await until(`document.body.innerText.includes('No trustworthy offered-price observations')`); await click('Close evidence');
  await click('Next products'); await until(`document.body.innerText.includes('Fixture Second Product')`); await click('Previous products'); await until(`document.body.innerText.includes('Fixture Product')`);
  await evaluate('window.productError=true'); await click('Refresh'); await until(`document.body.innerText.includes('Synthetic report unavailable')`);
  await evaluate('window.productError=false;window.productEmpty=true'); await click('Retry products'); await until(`document.body.innerText.includes('No products match these criteria')`);
  await click('Cart lifecycle'); await until(`document.body.innerText.includes('Cart abandonment is unavailable')`);
  console.log('PASS admin browser: wholesale default, date/segment form, cohorts, safe reason labels, restricted follow-up, pagination, desktop/mobile layouts.');
  await send('Page.navigate', { url: `http://127.0.0.1:${admin.address().port}/sales-intelligence` });
  await until(`document.body.innerText.toLowerCase().includes('sales overview') && document.body.innerText.toLowerCase().includes('offers & opportunities')`); await click('Product Profitability');
  await until(`document.body.innerText.includes('Cost fixture') && document.body.innerText.includes('Profit recording: not activated')`);
  assert.ok(await evaluate(`document.body.innerText.includes('Unavailable') && document.body.innerText.includes('$36.00') && !document.body.innerText.includes('USD for monetary amounts')`));
  await click('Next'); await until(`document.body.innerText.includes('Second profit product')`); await click('Previous'); await until(`document.body.innerText.includes('Cost fixture')`);
  await evaluate(`window.salesError=true`); await click('Refresh'); await until(`document.body.innerText.includes('Synthetic sales report error')`);
  await evaluate(`window.salesError=false;window.salesEmpty=true`); await click('Refresh'); await until(`document.body.innerText.includes('No qualifying results')`);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= 410'), true, 'Sales report fits mobile viewport');
  await send('Page.navigate', { url: `http://127.0.0.1:${admin.address().port}/products` });
  await until(`document.body.innerText.includes('Cost fixture')`); await click('Edit');
  await until(`document.querySelector('input[aria-label="Cost ($)"]')`);
  assert.equal(await evaluate(`document.querySelectorAll('.cost-pricing input').length`), 3);
  const setInput = async (name, value) => { await evaluate(`document.querySelector('input[aria-label=${JSON.stringify(name)}]').focus(); document.querySelector('input[aria-label=${JSON.stringify(name)}]').select()`); await send('Input.insertText', { text: value }); };
  await setInput('Cost ($)', '10');
  await until(`document.querySelector('input[aria-label="Profit (%)"]').value==='20'`);
  assert.equal(await evaluate(`document.querySelector('input[aria-label="Selling Price ($)"]').value`), '12');
  await setInput('Profit (%)', '30'); await until(`Number(document.querySelector('input[aria-label="Selling Price ($)"]').value)===13`);
  // Selling-only edit: Cost stays $10 (never derived) and Percentage is recalculated.
  await setInput('Selling Price ($)', '26'); await until(`Number(document.querySelector('input[aria-label="Profit (%)"]').value)===160`);
  assert.equal(await evaluate(`document.querySelector('input[aria-label="Cost ($)"]').value`), '10');
  assert.ok(!(await evaluate('window.priceRequests.filter(r => r.recent).some(r => !r.recent.includes("cost"))')), 'cost is part of every calculation request');
  await click('Update Product'); await until(`!document.querySelector('.cost-pricing')`);
  assert.equal(await evaluate('window.savedProduct.price'), 26); assert.equal(await evaluate('window.savedProduct.costPrice'), 10);
  await click('Edit'); await until(`document.querySelector('input[aria-label="Cost ($)"]')?.value==='10' && document.querySelector('input[aria-label="Profit (%)"]')?.value==='160'`);
  // Established product, Cost-only edit: Percentage stays 160%, Selling Price recalculated ($12 × 2.6 = $31.20).
  await setInput('Cost ($)', '12'); await until(`Math.abs(Number(document.querySelector('input[aria-label="Selling Price ($)"]').value) - 31.2) < 0.001`);
  assert.equal(await evaluate(`document.querySelector('input[aria-label="Profit (%)"]').value`), '160');
  // Below cost: required message shown and Save blocked; nothing saved, cost not changed.
  await setInput('Selling Price ($)', '5'); await until(`document.body.innerText.includes('Selling price cannot be lower than purchase cost.')`);
  await click('Update Product'); await wait(400);
  assert.ok(await evaluate(`!!document.querySelector('.cost-pricing')`), 'form stays open'); assert.equal(await evaluate('window.savedProduct.price'), 26); assert.equal(await evaluate('window.savedProduct.costPrice'), 10);
  await setInput('Selling Price ($)', '30'); await until(`!document.body.innerText.includes('Selling price cannot be lower than purchase cost.') && Number(document.querySelector('input[aria-label="Profit (%)"]').value)===150`);
  // Class-specific warning BEFORE saving: base $12.20 is above the $12 cost, but A-D (-3%) = $11.83 is not.
  await until(`document.querySelector('.cost-pricing-classes')?.innerText.includes('A-D $29.10')`);
  await setInput('Selling Price ($)', '12.2'); await until(`document.querySelector('.cost-pricing-classes .below')?.innerText.includes('A-D $11.83') && document.body.innerText.includes('Below cost: A-D $11.83')`);
  assert.ok(!(await evaluate(`document.querySelector('.cost-pricing-classes').innerText.includes('B-D $12.20 — below cost')`)), 'only the breaching class is flagged');
  await click('Update Product'); await wait(400);
  assert.ok(await evaluate(`!!document.querySelector('.cost-pricing')`), 'Save blocked by the class floor'); assert.equal(await evaluate('window.savedProduct.price'), 26);
  // A discount that drives classes below cost is flagged too (form discount field feeds the preview).
  await setInput('Selling Price ($)', '30'); await until(`!document.querySelector('.cost-pricing-classes .below')`);
  await evaluate(`(() => { const input = document.querySelector('input[name="discount"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, '70'); input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await until(`document.body.innerText.includes('Below cost: A-D $8.73, B-D $9.00, C-D $9.90')`);
  await evaluate(`(() => { const input = document.querySelector('input[name="discount"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, '0'); input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await until(`!document.querySelector('.cost-pricing-classes .below')`);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= 410'), true, 'Three-field calculator fits mobile');
  console.log('PASS sales/profit browser: unknown profit, disabled gates, pagination, failures/empty state, all three calculator editing combinations, normal save and reload, mobile layout.');
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + customerFixture.toString() + ')()' });
  await send('Page.navigate', { url: `http://127.0.0.1:${customer.address().port}/settings` });
  await until(`document.querySelector('[role="switch"]') && !document.querySelector('[role="switch"]').disabled`);
  assert.equal(await evaluate(`window.analyticsCalls.includes('/analytics/consent') || window.analyticsCalls.includes('/analytics/events')`), false, 'No collection before opt-in');
  assert.equal(await evaluate(`document.querySelectorAll('[role="dialog"]').length`), 0, 'No unsolicited consent popup');
  await evaluate(`document.querySelector('[role="switch"]').click()`); await until(`document.body.innerText.includes('Optional analytics enabled on this device.')`);
  await evaluate(`document.dispatchEvent(new Event('visibilitychange'))`);
  await until(`window.analyticsCalls.includes('/analytics/consent')`);
  await send('Page.navigate', { url: `http://127.0.0.1:${customer.address().port}/search` });
  await until(`document.querySelector('input[aria-label="Search products"]')`);
  await evaluate(`document.querySelector('input[aria-label="Search products"]').focus()`); await send('Input.insertText', { text: 'Test' });
  await until(`document.body.innerText.includes('Test grocery')`); await wait(1600);
  await evaluate(`document.dispatchEvent(new Event('visibilitychange'))`);
  await until(`window.recordedEvents.some(event=>event.name==='product_impression')`);
  assert.equal(await evaluate(`window.recordedEvents.filter(event=>event.name==='product_impression').length`), 1, 'Visible product deduplicates');
  assert.equal(await evaluate(`JSON.stringify(window.recordedEvents).includes('Test')`), false, 'Search text and product names never enter events');
  await send('Page.navigate', { url: `http://127.0.0.1:${customer.address().port}/settings` });
  await until(`document.querySelector('[role="switch"]')?.checked===true || document.querySelector('[role="switch"]')?.getAttribute('aria-checked')==='true'`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(node => node.textContent.includes('Turn off and remove analytics')).click()`);
  await until(`window.analyticsCalls.includes('/analytics/withdraw') && document.body.innerText.includes('Optional analytics is off on this device.')`);
  const privacy = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(evidence, 'customer-consent.png'), Buffer.from(privacy.data, 'base64'));
  await send('Page.navigate', { url: `http://127.0.0.1:${customer.address().port}/settings?analytics-disabled` });
  await until(`document.body.innerText.includes('Optional shopping analytics is currently disabled.')`);
  assert.equal(await evaluate(`window.analyticsCalls.some(route=>route==='/analytics/events'||route==='/analytics/consent')`), false, 'Disabled configuration never grants or collects');
  assert.equal(await evaluate(`document.querySelectorAll('[role="dialog"]').length`), 0);
  assert.equal(errors.length, 0, JSON.stringify(errors));
  console.log('PASS customer browser: production Web bundle, explicit opt-in, no pre-consent collection, withdrawal and no runtime exceptions. All APIs mocked.');
} finally {
  socket?.close(); chrome?.kill();
  for (const server of [admin, customer]) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}
