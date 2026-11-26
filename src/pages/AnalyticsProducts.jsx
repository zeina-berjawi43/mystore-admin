import { useEffect, useState } from 'react';
import axios from '../utils/admin-api';
import { getToken } from '../utils/auth';
import { analyticsDate } from '../utils/analytics-format';

const API = 'https://mystore-backend-u6ey.onrender.com/analytics';
const headers = () => ({ Authorization: `Bearer ${getToken()}` });
const metric = value => value == null ? 'Unavailable' : Number(value).toLocaleString();
const rate = value => value?.rate == null ? 'Unavailable' : `${(value.rate * 100).toFixed(1)}% (${metric(value.numerator)}/${metric(value.denominator)})`;
const money = value => value == null ? 'Unavailable' : `$${Number(value).toFixed(2)}`;
const categories = { high_interest: 'High Interest / Low Sales', low_visibility: 'Low Visibility', high_cart_dropoff: 'High Cart Drop-Off', strong: 'Strong Performers', no_orders: 'No Orders', declining: 'Decreasing Sales', potential_price_issue: 'Potential Price Issue' };
const initial = { department: '', category: '', brand: '', priceClass: '', availability: 'all', performance: 'all', sort: 'name', customerType: 'all', search: '' };

function PriceEvidence({ id, filters, close }) {
  const [data, setData] = useState(null), [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API}/products/${id}/price-evidence`, { params: filters, headers: headers(), signal: controller.signal })
      .then(response => setData(response.data)).catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || 'Price evidence unavailable. Narrow the range or retry.'); });
    return () => controller.abort();
  }, [id, filters]);
  return <section className="ca-panel" aria-label="Price evidence"><div className="ca-section-title"><h2>Price evidence</h2><button className="ca-secondary" onClick={close}>Close evidence</button></div>
    <p className="ca-help">Same product and pricing class only. Observational differences cannot establish that price caused a change in demand.</p>
    {error && <p role="alert" className="ca-error">{error}</p>}{!data && !error && <p role="status">Loading price evidence…</p>}
    {data && <>{!data.buckets.length ? <p className="ca-empty">No trustworthy offered-price observations. Historical displayed prices are unavailable.</p> : <div className="ca-table-scroll"><table><thead><tr><th>Class</th><th>Observed price</th><th>Unique viewers</th><th>Views</th><th>Subsequent same-price buyers</th><th>Conversion</th><th>Observed dates</th></tr></thead><tbody>{data.buckets.map(row => <tr key={`${row.priceClass}:${row.price}`}><td>{row.priceClass}</td><td>{money(row.price)}</td><td>{metric(row.viewers)}</td><td>{metric(row.views)}</td><td>{metric(row.convertedViewers)}</td><td>{row.viewers >= data.minViewers ? `${(100 * row.rate).toFixed(1)}%` : 'Insufficient sample'}</td><td>{analyticsDate(row.firstObservedAt)} — {analyticsDate(row.lastObservedAt)}</td></tr>)}</tbody></table></div>}
      <p><strong>Observed facts:</strong> {data.facts}</p><p><strong>Calculation:</strong> {data.calculation}</p><p><strong>Possible explanation:</strong> {data.hypothesis || 'Insufficient supporting evidence for a price-related hypothesis.'}</p><p>{data.reason || data.limitations}</p><p><strong>Recommended investigation:</strong> {data.investigation}</p></>}
  </section>;
}

export default function AnalyticsProducts({ filters, refresh }) {
  const [options, setOptions] = useState({ departments: [], categories: [], brands: [], classes: [] });
  const [draft, setDraft] = useState(initial), [extra, setExtra] = useState(initial), [pages, setPages] = useState([null]);
  const [result, setResult] = useState(null), [selected, setSelected] = useState(null);
  const [retry, setRetry] = useState(0);
  const key = JSON.stringify([filters, extra, pages, refresh, retry]);
  const data = result?.key === key ? result.data : null, error = result?.key === key ? result.error : '', loading = result?.key !== key;
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API}/product-options`, { headers: headers(), signal: controller.signal }).then(response => setOptions(response.data)).catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API}/products`, { params: { ...filters, ...extra, ...(pages.at(-1) ? { productCursor: pages.at(-1) } : {}) }, headers: headers(), signal: controller.signal })
      .then(response => { if (!controller.signal.aborted) setResult({ key, data: response.data, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setResult({ key, data: null, error: failure.response?.data?.message || 'Product analytics unavailable. Try a narrower range.' }); });
    return () => controller.abort();
  }, [filters, extra, pages, refresh, retry, key]);
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value, ...(key === 'department' ? { category: '' } : {}), ...(key === 'performance' && value !== 'all' ? { sort: 'name' } : {}) }));
  const query = { ...filters, ...extra };
  return <>
    <section className="ca-panel"><h2>Product Performance</h2><p className="ca-help">Order units and merchandise value use persisted order lines. Behavioral metrics cover consenting observations only; unavailable tracking is never shown as zero. Current saved-cart counts are operational snapshots across all groups.</p>
      <form className="ca-filters" aria-label="Product filters" onSubmit={event => { event.preventDefault(); setExtra({ ...draft }); setPages([null]); setSelected(null); }}>
        {['department', 'category', 'brand'].map(key => <label key={key}>{key[0].toUpperCase() + key.slice(1)}<select value={draft[key]} onChange={event => update(key, event.target.value)}><option value="">All</option>{options[`${key === 'category' ? 'categorie' : key}s`].filter(row => key !== 'category' || !draft.department || String(row.department?._id || row.department) === draft.department).map(row => <option key={row._id} value={row._id}>{row.name}</option>)}</select></label>)}
        <label>Pricing class<select value={draft.priceClass} onChange={event => update('priceClass', event.target.value)}><option value="">All classes</option>{options.classes.map(row => <option key={row.id} value={row.id}>{row.name} ({row.id})</option>)}</select></label>
        <label>Availability<select value={draft.availability} onChange={event => update('availability', event.target.value)}><option value="all">All</option><option value="true">Available</option><option value="false">Unavailable</option></select></label>
        <label>Performance<select value={draft.performance} onChange={event => update('performance', event.target.value)}><option value="all">All classifications</option>{Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Sort<select value={draft.sort} onChange={event => update('sort', event.target.value)}><option value="name">Catalog name</option>{draft.performance === 'all' && <><option value="views">Most viewed</option><option value="units">Most ordered units</option><option value="orders">Most orders</option><option value="revenue">Highest merchandise value</option></>}</select></label>
        <label>Customers<select value={draft.customerType} onChange={event => update('customerType', event.target.value)}>{Object.entries({ all: 'All', new: 'No prior order before period', returning: 'Prior order before period', with_orders: 'With retained orders', without_orders: 'Without orders', repeat: 'At least two retained orders' }).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        <label>Product name prefix<input maxLength={80} value={draft.search} onChange={event => update('search', event.target.value)} placeholder="Case-sensitive prefix" /></label><button className="ca-primary">Apply product filters</button>
      </form>{options.limited && <p className="ca-help">Filter options are bounded to 1,000 entries per list.</p>}
    </section>
    {error && <div role="alert" className="ca-error">{error} <button className="ca-secondary" onClick={() => setRetry(value => value + 1)}>Retry products</button></div>}
    {loading && <div role="status" className="ca-empty">Loading product performance…</div>}
    {!loading && data && <section className="ca-panel"><p className="ca-help">Coverage: {data.coverage.status.replaceAll('_', ' ')} · First captured product activity: {analyticsDate(data.coverage.firstObservedAt)} · {data.coverage.note}</p>
      {!data.products.length ? <div className="ca-empty">No products match this page and its criteria. {data.nextCursor && 'Continue to the next catalog page.'}</div> : <div className="ca-table-scroll"><table className="ca-product-table"><thead><tr>{['Product / ID', 'Department / category / brand', 'Current effective class prices', 'Impressions', 'View events', 'Unique viewer identities', 'Add events', 'Remove / decrease events', 'Distinct adding customers', 'Current saved carts', 'Orders', 'Units', 'Merchandise value', 'Registered view → cart', 'Registered view → order', 'Cart → order', 'Last order', 'Evidence / classification'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{data.products.map(product => <tr key={product.id}>
        <td><strong>{product.name}</strong><span className="ca-cell-detail">{product.id}</span><span className="ca-cell-detail">{product.available ? 'Available' : 'Unavailable'}</span></td>
        <td>{product.department.name}<span className="ca-cell-detail">{product.category.name} · {product.brand.name}</span></td>
        <td>{Object.entries(product.currentPrices).map(([id, quote]) => <span className="ca-cell-detail" key={id}>{quote.name} ({id}): {money(quote.amount)}</span>)}</td>
        {[product.impressions, product.views, product.viewers, product.adds, product.removes, product.cartActors, product.savedCarts, product.orders, product.units].map((value, index) => <td key={index}>{metric(value)}</td>)}
        <td>{money(product.merchandiseValue)}<span className="ca-cell-detail">Observed distinct carts: {metric(product.observedDistinctCarts)}</span><span className="ca-cell-detail">Repeat product buyers: {metric(product.repeatProductBuyers)}</span></td><td>{rate(product.viewToCart)}</td><td>{rate(product.viewToOrder)}</td><td>{rate(product.cartToOrder)}</td><td>{analyticsDate(product.lastOrderAt)}<span className="ca-cell-detail">In selected period</span></td>
        <td>{product.classification.labels.map(label => <span key={label} className="ca-badge">{categories[label]}</span>)}{product.classification.explanations.map(text => <span className="ca-cell-detail" key={text}>{text}</span>)}{product.classification.investigation && <p className="ca-help">{product.classification.investigation}</p>}<button className="ca-secondary" onClick={() => setSelected(product.id)}>Price evidence</button></td>
      </tr>)}</tbody></table></div>}
      <nav className="ca-pagination" aria-label="Product pages"><button className="ca-secondary" disabled={pages.length === 1} onClick={() => { setPages(value => value.slice(0, -1)); setSelected(null); }}>Previous products</button><span>Page {pages.length} · Up to 25 products</span><button className="ca-secondary" disabled={!data.nextCursor} onClick={() => { setPages(value => [...value, data.nextCursor]); setSelected(null); }}>Next products</button></nav>
      <p className="ca-help">Minimum samples: {data.thresholds.minViewers} registered viewers; {data.thresholds.minCartActors} adding customers; {data.thresholds.minOrders} orders. Price comparisons require {data.thresholds.minPriceViewers} viewers per price and class.</p><ul>{data.definitions.map(text => <li key={text}>{text}</li>)}</ul>
    </section>}
    {selected && <PriceEvidence key={`${selected}:${JSON.stringify(query)}`} id={selected} filters={query} close={() => setSelected(null)} />}
  </>;
}

export function AnalyticsCarts({ filters, refresh }) {
  const [result, setResult] = useState(null), [pages, setPages] = useState([null]);
  const key = JSON.stringify([filters, refresh, pages]), data = result?.key === key ? result.data : null, error = result?.key === key ? result.error : '';
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API}/carts`, { params: { ...filters, ...(pages.at(-1) ? { productCursor: pages.at(-1) } : {}) }, headers: headers(), signal: controller.signal }).then(response => { if (!controller.signal.aborted) setResult({ key, data: response.data, error: '' }); }).catch(failure => { if (!controller.signal.aborted) setResult({ key, data: null, error: failure.response?.data?.message || 'Cart analytics unavailable.' }); });
    return () => controller.abort();
  }, [filters, refresh, pages, key]);
  return <section className="ca-panel"><h2>Cart lifecycle</h2>{error && <p role="alert" className="ca-error">{error}</p>}{!data && !error && <p role="status">Loading cart analytics…</p>}{data && <>
    <h3>Observed checkout flows</h3>{data.checkout?.available ? <p>{metric(data.checkout.started)} started · {metric(data.checkout.converted)} linked to persisted orders · {metric(data.checkout.active)} active · {metric(data.checkout.inactive)} inactive beyond {data.inactivityHours} hours · {metric(data.checkout.unknown)} with an unlinked order outcome. Other subsequent orders prevent an abandonment claim.</p> : <p className="ca-help">Checkout abandonment is unavailable without observed starts and sufficient inactivity.</p>}
    {!data.available ? <p className="ca-empty">Cart abandonment is unavailable. No observed cart cycles for these filters.</p> : <>
      <div className="ca-observation">{Object.entries(data.states).map(([key, value]) => <span key={key}><strong>{key === 'inactive' ? `Inactive ≥ ${data.inactivityHours} hours` : key}:</strong> {metric(value)}</span>)}</div><p>Observed cart-to-order conversion: {rate(data.cartToOrder)}. Historical cart value: Unavailable.</p>
      <h3>Products in inactive carts</h3><div className="ca-table-scroll"><table><thead><tr><th>Product</th><th>Inactive carts</th><th>Saved units</th></tr></thead><tbody>{data.products.map(row => <tr key={row.id}><td>{row.name || row.id}</td><td>{metric(row.carts)}</td><td>{metric(row.units)}</td></tr>)}</tbody></table></div>
      <h3>Observed cart cycles</h3><div className="ca-table-scroll"><table><thead><tr><th>State</th><th>Class</th><th>Platform</th><th>Lines / units</th><th>Started</th><th>Last observed activity</th></tr></thead><tbody>{data.carts.map(row => <tr key={row._id}><td>{row.classification}</td><td>{row.priceClass}</td><td>{row.platform}</td><td>{metric(row.lines)} / {metric(row.units)}</td><td>{analyticsDate(row.startedAt)}</td><td>{analyticsDate(row.lastActivity)}</td></tr>)}</tbody></table></div>
      <nav className="ca-pagination" aria-label="Cart pages"><button className="ca-secondary" disabled={pages.length === 1} onClick={() => setPages(value => value.slice(0, -1))}>Previous carts</button><span>Page {pages.length}</span><button className="ca-secondary" disabled={!data.nextCursor} onClick={() => setPages(value => [...value, data.nextCursor])}>Next carts</button></nav>
    </>}<p className="ca-help">{data.note}</p>
  </>}</section>;
}

export function AnalyticsFunnel({ filters, refresh }) {
  const [result, setResult] = useState(null);
  const key = JSON.stringify([filters, refresh]), data = result?.key === key ? result.data : null, error = result?.key === key ? result.error : '';
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API}/funnel`, { params: filters, headers: headers(), signal: controller.signal }).then(response => { if (!controller.signal.aborted) setResult({ key, data: response.data, error: '' }); }).catch(failure => { if (!controller.signal.aborted) setResult({ key, data: null, error: failure.response?.data?.message || 'Funnel unavailable.' }); });
    return () => controller.abort();
  }, [filters, refresh, key]);
  return <section className="ca-panel"><h2>Sales funnel</h2>{error && <p role="alert">{error}</p>}{!data && !error && <p role="status">Loading funnel…</p>}{data && <>{!data.available ? <p className="ca-empty">No observed discovery cohort. Funnel conversion is unavailable.</p> : <div className="ca-funnel">{data.stages.map((row, index) => <div className="ca-stage" key={row.name}><div><span>{row.name}</span><strong>{metric(row.customers)} customers{index > 0 && ` · ${rate({ rate: data.stages[index - 1].customers ? row.customers / data.stages[index - 1].customers : null, numerator: row.customers, denominator: data.stages[index - 1].customers })}`}</strong></div><div className="ca-track"><i style={{ width: `${100 * row.customers / Math.max(data.stages[0].customers, 1)}%` }} /></div></div>)}</div>}<p className="ca-help">{data.definition}</p></>}</section>;
}
