import { useEffect, useState } from 'react';
import api from '../utils/admin-api';
import { getToken } from '../utils/auth';
import { analyticsRange } from '../utils/analytics-format';
import './CustomerAnalytics.css';
const API = 'https://mystore-backend-u6ey.onrender.com';
const behavior = { registration: 'Registration & Conversion', products: 'Product Performance', funnel: 'Sales Funnel', carts: 'Cart Abandonment', price: 'Price Analysis' };
const label = value => value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
function displayMetric(value) {
  if (value == null) return 'Unavailable';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
  if (typeof value === 'object') { if ('rate' in value) return value.rate == null ? 'Unavailable' : `${(value.rate * 100).toFixed(1)}% (${value.numerator}/${value.denominator})`; if (value.labels) return value.labels.join(', ') || 'Insufficient evidence'; return JSON.stringify(value); }
  return String(value);
}
export default function SalesIntelligence() {
  const [config, setConfig] = useState(null), [options, setOptions] = useState(null), [kind, setKind] = useState('overview');
  const [draft, setDraft] = useState(() => ({ ...analyticsRange('30'), priceClass: '', department: '', category: '', brand: '', availability: 'all', search: '', productId: '' }));
  const [query, setQuery] = useState(() => ({ ...analyticsRange('30') })), [page, setPage] = useState(1), [sort, setSort] = useState(''), [direction, setDirection] = useState('desc'), [cursors, setCursors] = useState(['']);
  const [result, setResult] = useState(null), [refresh, setRefresh] = useState(0);
  const key = JSON.stringify([kind, query, page, sort, direction, cursors, refresh]);
  const data = result?.key === key ? result.data : null, error = result?.key === key ? result.error : '', loading = result?.key !== key;
  useEffect(() => { let active = true; const headers = { Authorization: `Bearer ${getToken()}` };
    void Promise.all([api.get(`${API}/intelligence/config`, { headers }), api.get(`${API}/analytics/product-options`, { headers })]).then(([a, b]) => { if (active) { setConfig(a.data); setOptions(b.data); } }).catch(() => { if (active) setConfig({ reports: {}, error: 'Report configuration unavailable. Check your permissions and retry.' }); });
    return () => { active = false; };
  }, [refresh]);
  useEffect(() => {
    const controller = new AbortController(), behavioral = Object.hasOwn(behavior, kind);
    const params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== ''));
    if (behavioral) { params.sort = 'name'; if (cursors.at(-1)) params.productCursor = cursors.at(-1); if (kind !== 'price') delete params.productId; }
    else { delete params.productId; params.page = page; if (sort) { params.sort = sort; params.direction = direction; } }
    api.get(`${API}/intelligence/${behavioral ? 'behavior' : 'reports'}/${kind}`, { params, signal: controller.signal, headers: { Authorization: `Bearer ${getToken()}` } }).then(r => { if (!controller.signal.aborted) setResult({ key, data: r.data }); }).catch(e => { if (!controller.signal.aborted) setResult({ key, error: e.response?.data?.message || 'Report unavailable. Retry or select a smaller date range.' }); });
    return () => controller.abort();
  }, [key, kind, query, page, sort, direction, cursors, refresh]);
  const changeKind = value => { setKind(value); setPage(1); setSort(''); setCursors(['']); };
  const filter = (field, value) => setDraft(previous => ({ ...previous, [field]: value }));
  return <main className="customer-analytics"><header className="ca-header"><div><p className="ca-eyebrow">MANAGEMENT INTELLIGENCE</p><h1>Sales & Profit</h1><p>Authoritative sales, confidential costs and evidence-based investigations.</p></div><button onClick={() => setRefresh(n => n + 1)}>Refresh</button></header>
    <div className="ca-notice">Behavioral collection: {config?.behavioralEnabled ? 'Enabled for approved permissions' : 'Disabled'}. Profit activation: {config?.profitActivation || 'Not activated'}. Historical profits are unavailable. {config?.error}</div>
    <form className="ca-filters" onSubmit={e => { e.preventDefault(); setPage(1); setCursors(['']); setQuery({ ...draft }); }}>
      <label>Report<select value={kind} onChange={e => changeKind(e.target.value)}>{Object.entries({ ...(config?.reports || { overview: 'Sales & Profit Overview' }), ...behavior }).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Date preset<select defaultValue="custom" onChange={e => { if (e.target.value !== 'custom') setDraft(p => ({ ...p, ...analyticsRange(e.target.value) })); }}><option value="custom">Custom</option>{[['today', 'Today'], ['yesterday', 'Yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days']].map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
      {['from', 'to'].map(field => <label key={field}>{label(field)}<input type="date" value={draft[field]} onChange={e => filter(field, e.target.value)} required /></label>)}
      {['department', 'category', 'brand', 'priceClass'].map(field => <label key={field}>{label(field)}<select value={draft[field]} onChange={e => filter(field, e.target.value)}><option value="">All</option>{(options?.[field === 'priceClass' ? 'classes' : field === 'category' ? 'categories' : field + 's'] || []).map(v => <option key={v.id || v._id} value={v.id || v._id}>{v.name}</option>)}</select></label>)}
      <label>Availability<select value={draft.availability} onChange={e => filter('availability', e.target.value)}><option value="all">All</option><option value="true">Available</option><option value="false">Unavailable</option></select></label>
      <label>Product name prefix<input value={draft.search} maxLength={80} onChange={e => filter('search', e.target.value)} /></label>
      {kind === 'price' && <label>Product ID<input value={draft.productId} onChange={e => filter('productId', e.target.value)} required /></label>}<button className="ca-primary">Apply filters</button>
    </form>
    {loading && <p role="status">Loading report…</p>}{error && <div role="alert" className="ca-error">{error}</div>}
    {data && <><h2>{data.title}</h2>{data.scope && <p>{data.scope}</p>}{data.summary && <div className="ca-metrics">{['revenue', 'knownGrossProfit', 'profitCoverage', 'grossMargin', 'aov', 'orders', 'repeatPurchaseRate'].map(k => <article className="ca-metric" key={k}><span>{label(k)}</span><strong>{displayMetric(data.summary[k])}</strong><small>{['profitCoverage', 'grossMargin', 'repeatPurchaseRate'].includes(k) ? 'Ratio (0–1), defined on supported records' : 'USD for monetary amounts'}</small></article>)}</div>}
      {data.coverage && !data.coverage.available && <p className="ca-notice">Behavioral data unavailable. Missing observations do not mean zero customer interest.</p>}
      <div className="ca-table-scroll"><table><thead><tr>{data.columns.map(c => <th key={c}><button disabled={Object.hasOwn(behavior, kind)} onClick={() => { setSort(c); setDirection(sort === c && direction === 'desc' ? 'asc' : 'desc'); setPage(1); }}>{label(c)}</button></th>)}</tr></thead><tbody>{data.rows.map((r, i) => <tr key={r.id || r.order || i}>{data.columns.map(c => <td key={c}>{displayMetric(r[c])}</td>)}</tr>)}</tbody></table></div>
      {!data.rows.length && <p>No qualifying records in this period. Unknown profit and behavioral values remain unavailable.</p>}
      <div className="ca-pagination"><button disabled={page === 1 && cursors.length === 1} onClick={() => Object.hasOwn(behavior, kind) ? setCursors(v => v.slice(0, -1)) : setPage(v => v - 1)}>Previous</button><span>Page {Object.hasOwn(behavior, kind) ? cursors.length : page}</span><button disabled={!data.hasNext} onClick={() => Object.hasOwn(behavior, kind) ? setCursors(v => [...v, data.nextCursor]) : setPage(v => v + 1)}>Next</button></div>
      {data.checkout && <p>Checkout states: {displayMetric(data.checkout)}. Cart conversion: {displayMetric(data.cartToOrder)}</p>}
      <details><summary>Metric definitions & limitations</summary>{data.definitions.map((text, i) => <p key={i}>{text}</p>)}</details>
    </>}
  </main>;
}
