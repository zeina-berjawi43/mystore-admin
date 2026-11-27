import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/admin-api';
import { getToken } from '../utils/auth';
import { analyticsRange } from '../utils/analytics-format';
import { money, count, percent, formatCell, label, TIER_BADGE } from '../utils/report-format';
import { Kpi, Notice, BarChart, ReportTable } from '../components/ReportKit';
import AnalyticsProducts, { AnalyticsCarts, AnalyticsFunnel, PriceEvidence } from './AnalyticsProducts';
import './CustomerAnalytics.css';
const API = 'https://mystore-backend-u6ey.onrender.com';
// Five business sections. Report ids are the shared backend contract (also used by the Admin App).
const SECTIONS = [
  ['Sales Overview', ['overview', 'trends', 'classes', 'aov', 'aov_trends']],
  ['Products & Demand', ['categories', 'brands', 'pareto', 'repeat', 'baskets', 'product_trends', 'category_trends']],
  ['Customers & Conversion', ['registration', 'products', 'funnel', 'carts']],
  ['Profit & Costs', ['profitability', 'orders', 'leakage', 'missing_cost', 'low_margin']],
  ['Offers & Opportunities', ['promotions', 'recommendations', 'opportunities', 'price']],
];
// Customer-behavior reports are owned by Customer Analytics; here they reuse the same components.
const CANONICAL = { registration: 'Registration & Conversion', products: 'Product Performance', funnel: 'Sales Funnel', carts: 'Cart Abandonment', price: 'Price Analysis' };
const ZERO_OPTION = ['categories', 'brands', 'profitability', 'product_trends', 'category_trends'];
const NO_SORT = ['overview', 'trends', 'aov_trends', 'opportunities'];
const REC_SORT = ['product', 'orders', 'knownGrossProfit'];
const TIER_TITLES = [['evidence', 'Evidence-based opportunities', 'Minimum samples met; the reason lists the evidence.'], ['investigate', 'Worth investigating', 'A signal exists but does not prove a cause.'], ['insufficient', 'Insufficient evidence', 'Not enough sales, cost or observed activity for a recommendation.']];

function behaviorNotice(config) {
  if (!config) return 'Loading configuration…';
  const tracking = config.behavioralEnabled
    ? `Website behavioral analytics: On — first-party, disclosed in the Privacy notice${config.behavioralBasis === 'notice' ? ' (legitimate interest, no opt-in screen)' : ' (customer opt-in)'}${config.retentionDays ? `, kept ${config.retentionDays} days` : ''}. The current Android app is not instrumented, and earlier browsing was not recorded.`
    : 'Website behavioral analytics: Off. Views, carts and checkout steps are unavailable.';
  const profit = config.profitActivation ? `Profit recording since ${new Date(config.profitActivation).toLocaleString('en-GB', { timeZone: 'Asia/Beirut', dateStyle: 'medium', timeStyle: 'short' })}; earlier orders have no profit.` : 'Profit recording: not activated.';
  return `${tracking} ${profit}`;
}

function ProductPicker({ value, onChange }) {
  const [products, setProducts] = useState(null), [text, setText] = useState('');
  useEffect(() => { const c = new AbortController();
    api.get(`${API}/products/admin/all`, { signal: c.signal, headers: { Authorization: `Bearer ${getToken()}` } }).then(r => setProducts((r.data.products || r.data || []).map(p => ({ id: p._id, name: p.name })))).catch(() => setProducts([]));
    return () => c.abort(); }, []);
  const matches = useMemo(() => (products || []).filter(p => p.name.toLowerCase().includes(text.toLowerCase())).slice(0, 50), [products, text]);
  return <div className="rk-picker"><label>Find a product<input value={text} placeholder={products ? 'Type part of a product name' : 'Loading products…'} onChange={e => setText(e.target.value)} /></label>
    {text && <ul role="listbox" aria-label="Matching products">{matches.map(p => <li key={p.id}><button className={value === p.id ? 'ca-primary' : 'ca-secondary'} onClick={() => { onChange(p.id); setText(p.name); }}>{p.name}</button></li>)}{!matches.length && <li className="ca-help">No matching products.</li>}</ul>}
    <p className="ca-help">Products with the same name are listed separately; they are different catalog records.</p></div>;
}

function Extras({ kind, data }) {
  const s = data.summary || {};
  if (kind === 'baskets' && data.basketStats) return <p className="ca-help">{count(data.basketStats.eligibleBaskets)} qualifying orders ({count(data.basketStats.largeBasketsIncluded)} large wholesale baskets included, {count(data.basketStats.excludedBaskets)} excluded). Pairs need at least {data.basketStats.minimumCoPurchases} shared orders and {data.basketStats.minimumBaskets} qualifying orders.</p>;
  if (kind === 'missing_cost' && data.costCompletion) return <><div className="ca-metrics rk-metrics-3"><Kpi title="Catalog with cost" value={percent(data.costCompletion.rate, 'Unavailable', 1)} detail={`${count(data.costCompletion.withCost)} of ${count(data.costCompletion.products)} products in these filters`} accent /><Kpi title="Sold, no cost" value={count(data.costCompletion.soldWithoutCost)} detail="Highest priority: sold in this period" /><Kpi title="Where to add costs" value={<Link to="/products">Products →</Link>} detail="Use the existing Cost / Profit / Selling Price calculator. Prices are not changed by entering a cost." /></div></>;
  if (kind === 'low_margin' && data.marginEvidence) return <p className="ca-help">{count(data.marginEvidence.productsWithKnownMargin)} products have a known realized margin; {count(data.marginEvidence.soldWithUnknownMargin)} sold products have an unknown margin and were not evaluated. Low margin = gross margin (profit ÷ sales) below 10%; markup (profit ÷ cost) is shown separately.</p>;
  if (kind === 'pareto' && data.classCounts) return <p className="ca-help">Class A: {count(data.classCounts.A)} products · B: {count(data.classCounts.B)} · C: {count(data.classCounts.C)}. Classes are computed over all products in the filters, then paged.</p>;
  if (['product_trends', 'category_trends', 'trends'].includes(kind) && data.previous) return <p className="ca-help">Compared with {data.previous.from} to {data.previous.to}{data.previous.orders != null ? ` (${count(data.previous.orders)} orders, ${money(data.previous.revenue)})` : ''}. A large percentage from a tiny base is not proof of lasting demand.</p>;
  if (kind === 'recommendations' && data.tiers) return <p className="ca-help">On this page: {count(data.tiers.evidence)} evidence-based · {count(data.tiers.investigate)} worth investigating · {count(data.tiers.insufficient)} insufficient evidence. {data.coverageNote}</p>;
  if (kind === 'orders') return <p className="ca-help">{count(s.validSnapshots)} orders have a profit snapshot; orders before profit recording show “Before profit recording”. Known profit is shown only for costed lines.</p>;
  return null;
}

export default function SalesIntelligence() {
  const [config, setConfig] = useState(null), [options, setOptions] = useState(null), [kind, setKind] = useState('overview');
  const [draft, setDraft] = useState(() => ({ ...analyticsRange('30'), priceClass: '', department: '', category: '', brand: '', availability: 'all', search: '' }));
  const [query, setQuery] = useState(() => ({ ...analyticsRange('30') })), [page, setPage] = useState(1), [sort, setSort] = useState(null);
  const [grain, setGrain] = useState('day'), [basis, setBasis] = useState('revenue'), [includeZero, setIncludeZero] = useState(false), [productId, setProductId] = useState('');
  const [result, setResult] = useState(null), [refresh, setRefresh] = useState(0);
  const canonical = Object.hasOwn(CANONICAL, kind);
  const key = JSON.stringify([kind, query, page, sort, grain, basis, includeZero, refresh]);
  const data = result?.key === key ? result.data : null, error = result?.key === key ? result.error : '', loading = !canonical || kind === 'registration' ? result?.key !== key : false;
  const titles = { ...(config?.reports || {}), ...CANONICAL };
  useEffect(() => { let active = true; const headers = { Authorization: `Bearer ${getToken()}` };
    void Promise.all([api.get(`${API}/intelligence/config`, { headers }), api.get(`${API}/analytics/product-options`, { headers })]).then(([a, b]) => { if (active) { setConfig(a.data); setOptions(b.data); } }).catch(() => { if (active) setConfig({ reports: {}, error: 'Report configuration unavailable. Check your permissions and retry.' }); });
    return () => { active = false; };
  }, [refresh]);
  useEffect(() => {
    if (canonical && kind !== 'registration') return undefined;
    const controller = new AbortController(), params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== ''));
    if (kind !== 'registration') { params.page = page; if (sort) { params.sort = sort.field; params.direction = sort.direction; } if (['trends', 'aov_trends'].includes(kind)) params.grain = grain; if (kind === 'pareto') params.basis = basis; if (ZERO_OPTION.includes(kind) && includeZero) params.includeZero = 'true'; }
    else for (const k of ['priceClass', 'availability', 'search', 'department', 'category', 'brand']) delete params[k];
    api.get(`${API}/intelligence/${kind === 'registration' ? 'behavior' : 'reports'}/${kind}`, { params, signal: controller.signal, headers: { Authorization: `Bearer ${getToken()}` } }).then(r => { if (!controller.signal.aborted) setResult({ key, data: r.data }); }).catch(e => { if (!controller.signal.aborted) setResult({ key, error: e.response?.data?.message || 'Report unavailable. Retry or select a smaller date range.' }); });
    return () => controller.abort();
  }, [key, kind, query, page, sort, grain, basis, includeZero, canonical]);
  const changeKind = value => { setKind(value); setPage(1); setSort(null); };
  const filter = (field, value) => setDraft(previous => ({ ...previous, [field]: value }));
  const onSort = column => { if (NO_SORT.includes(kind) || (kind === 'recommendations' && !REC_SORT.includes(column))) return; setSort(s => ({ field: column, direction: s?.field === column && s.direction === 'desc' ? 'asc' : 'desc' })); setPage(1); };
  const caFilters = { from: query.from, to: query.to, group: 'all', platform: 'all', campaign: 'all' };
  const section = SECTIONS.find(([, ids]) => ids.includes(kind))?.[0];
  const activeSort = sort || data?.sort;
  return <main className="customer-analytics"><header className="ca-header"><div><p className="ca-eyebrow">MANAGEMENT INTELLIGENCE</p><h1>Sales & Profit</h1><p>Sales performance, available profit evidence and opportunities worth investigating.</p></div><button className="ca-secondary" onClick={() => setRefresh(n => n + 1)}>Refresh</button></header>
    <Notice tone={config?.behavioralEnabled ? 'info' : 'muted'}>{behaviorNotice(config)} {config?.error}</Notice>
    <nav className="rk-sections" aria-label="Report sections">{SECTIONS.map(([name, ids]) => <div key={name} className={`rk-section${section === name ? ' rk-section-active' : ''}`}><h3>{name}</h3><div>{ids.map(id => <button key={id} aria-current={kind === id ? 'page' : undefined} className={kind === id ? 'ca-primary' : 'ca-secondary'} onClick={() => changeKind(id)}>{titles[id] || id}</button>)}</div></div>)}</nav>
    <form className="ca-filters" onSubmit={e => { e.preventDefault(); setPage(1); setQuery({ ...draft }); }}>
      <label>Date preset<select defaultValue="custom" onChange={e => { if (e.target.value !== 'custom') setDraft(p => ({ ...p, ...analyticsRange(e.target.value) })); }}><option value="custom">Custom</option>{[['today', 'Today'], ['yesterday', 'Yesterday'], ['7', 'Last 7 days'], ['30', 'Last 30 days']].map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
      {['from', 'to'].map(field => <label key={field}>{field === 'from' ? 'From' : 'To'}<input type="date" value={draft[field]} onChange={e => filter(field, e.target.value)} required /></label>)}
      {!canonical && <>{['department', 'category', 'brand', 'priceClass'].map(field => <label key={field}>{field === 'priceClass' ? 'Price class' : label(field)}<select value={draft[field]} onChange={e => filter(field, e.target.value)}><option value="">All</option>{(options?.[field === 'priceClass' ? 'classes' : field === 'category' ? 'categories' : field + 's'] || []).map(v => <option key={v.id || v._id} value={v.id || v._id}>{v.name}</option>)}</select></label>)}
        <label>Availability<select value={draft.availability} onChange={e => filter('availability', e.target.value)}><option value="all">All</option><option value="true">Available</option><option value="false">Unavailable</option></select></label>
        <label>Product name starts with<input value={draft.search} maxLength={80} onChange={e => filter('search', e.target.value)} /></label></>}
      <button className="ca-primary">Apply filters</button>
    </form>
    <div className="rk-controls">
      {['trends', 'aov_trends'].includes(kind) && <label>Group by<select value={grain} onChange={e => { setGrain(e.target.value); setPage(1); }}><option value="day">Day</option><option value="week">Week (Mon–Sun)</option><option value="month">Month</option></select></label>}
      {kind === 'pareto' && <label>Rank by<select value={basis} onChange={e => { setBasis(e.target.value); setPage(1); setSort(null); }}><option value="revenue">Sales</option><option value="units">Units</option><option value="knownGrossProfit">Known gross profit</option></select></label>}
      {ZERO_OPTION.includes(kind) && <label className="rk-check"><input type="checkbox" checked={includeZero} onChange={e => { setIncludeZero(e.target.checked); setPage(1); }} /> Include rows with no sales</label>}
    </div>

    {canonical && kind !== 'registration' ? <>
      {kind === 'products' && <AnalyticsProducts key={JSON.stringify(caFilters)} filters={caFilters} refresh={refresh} />}
      {kind === 'funnel' && <AnalyticsFunnel key={JSON.stringify(caFilters)} filters={caFilters} refresh={refresh} />}
      {kind === 'carts' && <AnalyticsCarts key={JSON.stringify(caFilters)} filters={caFilters} refresh={refresh} />}
      {kind === 'price' && <section className="ca-panel"><h2>Price Analysis</h2><p className="ca-help">Observed offered prices are server-validated at the moment a signed-in customer saw them; current prices are never used as historical prices.</p><ProductPicker value={productId} onChange={setProductId} /></section>}
      {kind === 'price' && productId && <PriceEvidence key={`${productId}:${JSON.stringify(caFilters)}`} id={productId} filters={caFilters} close={() => setProductId('')} />}
      <p className="ca-help">This report is shared with <Link to="/customer-analytics">Customer Analytics</Link>, which offers more filters (customer group, platform, campaign).</p>
    </> : <>
      {loading && <p role="status" className="ca-empty">Loading report…</p>}{error && <div role="alert" className="ca-error">{error}</div>}
      {data && <>
        <div className="ca-section-title"><h2>{data.title || titles[kind]}</h2><span>{data.from} to {data.to} · Asia/Beirut</span></div>
        {data.scope && kind !== 'registration' && <p className="ca-help">{data.scope}</p>}
        {data.notice && <Notice tone="muted">{data.notice}</Notice>}
        {kind === 'overview' ? <>
          <div className="ca-metrics">{data.rows.map(r => <Kpi key={r.metric} title={r.metric} value={formatCell(r.value, 'value', { value: r.format })} detail={r.note} accent={['Booked sales', 'Orders', 'Known gross profit'].includes(r.metric)} />)}</div>
          {data.diagnostics && <details className="ca-panel"><summary>Profit snapshot diagnostics</summary><ReportTable columns={['metric', 'value']} sortable={false} rows={Object.entries(data.diagnostics).map(([metric, value]) => ({ metric: label(metric), value, format: /Coverage/.test(metric) ? 'percent' : /Revenue|Discounts|Costs/.test(metric) ? 'money' : 'count' }))} /></details>}
        </> : <>
          {kind === 'registration' && <Notice tone="muted">Customer Analytics is the main place for conversion analysis. Registration cohort columns describe accounts requested in the period; sales columns describe all orders placed in the period. The two are different populations and are never divided by each other.</Notice>}
          <Extras kind={kind} data={data} />
          {data.chart && <section className="ca-panel">{['trends', 'aov_trends'].includes(kind) ? <BarChart title={kind === 'aov_trends' ? 'Average order value by period (gaps = no orders)' : 'Booked sales by period'} data={data.chart} format="money" /> : kind === 'pareto' ? <BarChart horizontal title="Cumulative share (top 40)" data={data.chart} format="percent" /> : <BarChart horizontal title={`Top ${kind === 'categories' ? 'categories' : 'brands'} by sales`} data={data.chart} format="money" />}</section>}
          {kind === 'recommendations' ? TIER_TITLES.map(([tier, heading, help]) => { const rows = data.rows.filter(r => r.tier === tier); return rows.length ? <section className="ca-panel" key={tier}><h3>{heading} <span className={`ca-badge ${TIER_BADGE[tier]}`}>{rows.length}</span></h3><p className="ca-help">{help}</p><ReportTable columns={['product', 'action', 'reason', 'sample', 'orders', 'knownGrossProfit']} rows={rows} formats={data.formats} sort={activeSort} onSort={onSort} /></section> : null; })
            : data.rows.length ? <ReportTable columns={data.columns} rows={data.rows} formats={data.formats} sort={NO_SORT.includes(kind) ? null : activeSort} onSort={kind === 'registration' || NO_SORT.includes(kind) ? null : onSort}
              renderCell={(c, r) => c === 'classification' ? <span className={`ca-badge ${r.classification === 'A' ? 'ca-badge-green' : ''}`}>{r.classification}</span> : c === 'profitStatus' ? <span className={`ca-badge ${r.profitStatus === 'Complete' ? 'ca-badge-green' : /Partial|No product/.test(r.profitStatus) ? 'ca-badge-amber' : ''}`}>{r.profitStatus}</span> : ['aov', 'medianOrderValue'].includes(c) && r.orders === 0 ? 'No orders' : undefined} />
              : !data.notice && <div className="ca-empty">No qualifying results for these filters. This does not mean the measure is zero; see the definitions below.</div>}
          {data.hasNext != null && (page > 1 || data.hasNext) && <div className="ca-pagination"><button className="ca-secondary" disabled={page === 1} onClick={() => setPage(v => v - 1)}>Previous</button><span>Page {page}{data.totalRows != null ? ` · ${count(data.totalRows)} results` : ''}</span><button className="ca-secondary" disabled={!data.hasNext} onClick={() => setPage(v => v + 1)}>Next</button></div>}
          {kind === 'registration' && <p className="ca-help"><Link to="/customer-analytics">Open Customer Analytics →</Link></p>}
        </>}
        <details className="rk-definitions"><summary>Definitions & limitations</summary>{(data.definitions || []).map((text, i) => <p key={i}>{text}</p>)}</details>
      </>}
    </>}
  </main>;
}
