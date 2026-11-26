import { useEffect, useState } from 'react';
import axios from '../utils/admin-api';
import { getToken } from '../utils/auth';
import { analyticsDay, analyticsDate, analyticsReason, conversion, analyticsRange } from '../utils/analytics-format';
import AnalyticsProducts, { AnalyticsCarts, AnalyticsFunnel } from './AnalyticsProducts';
import './CustomerAnalytics.css';

const API = 'https://mystore-backend-u6ey.onrender.com/analytics';
const count = value => Number(value || 0).toLocaleString();
const initial = () => ({ ...analyticsRange('30'), group: 'wholesale', platform: 'all', campaign: 'all' });
function Metric({ label, value, detail, accent }) {
  return <article className={`ca-metric${accent ? ' ca-metric-accent' : ''}`}><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}
function Cohort({ days, registrations }) {
  const eligible = registrations[`eligible${days}`] || 0, converted = registrations[`converted${days}`] || 0;
  return <div className="ca-cohort"><div><strong>{days}-day first order</strong><span>{count(converted)} of {count(eligible)} mature verified customers</span></div><b>{conversion(converted, eligible)}</b></div>;
}
export default function CustomerAnalytics() {
  const [draft, setDraft] = useState(initial), [filters, setFilters] = useState(initial);
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState('overview'), [refresh, setRefresh] = useState(0);
  const [followResult, setFollowResult] = useState(null);
  const [cursorStack, setCursorStack] = useState([null]), [verification, setVerification] = useState('all'), [buyer, setBuyer] = useState('never');
  const key = JSON.stringify([filters, refresh]), followKey = JSON.stringify([filters, cursorStack, verification, buyer, refresh]);
  const data = result?.key === key ? result.data : null, error = result?.key === key ? result.error : '', loading = result?.key !== key;
  const followup = followResult?.key === followKey ? followResult.data : null, followError = followResult?.key === followKey ? followResult.error : '', followLoading = followResult?.key !== followKey;
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    axios.get(`${API}/summary`, { params: filters, signal: controller.signal, headers: { Authorization: `Bearer ${getToken()}` } })
      .then(response => { if (active) setResult({ key, data: response.data, error: '' }); })
      .catch(failure => { if (active) setResult({ key, data: null, error: failure.response?.data?.message || 'Customer analytics could not be loaded. Retry in a moment.' }); });
    return () => { active = false; controller.abort(); };
  }, [filters, refresh, key]);
  useEffect(() => {
    if (tab !== 'followup' || !data?.followupAllowed) return;
    const controller = new AbortController();
    axios.get(`${API}/follow-up`, { params: { ...filters, verification, buyer, ...(cursorStack.at(-1) ? { cursor: cursorStack.at(-1) } : {}) }, signal: controller.signal, headers: { Authorization: `Bearer ${getToken()}` } })
      .then(response => { if (!controller.signal.aborted) setFollowResult({ key: followKey, data: response.data, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setFollowResult({ key: followKey, data: null, error: failure.response?.data?.message || 'Follow-up could not be loaded.' }); });
    return () => controller.abort();
  }, [tab, data?.followupAllowed, filters, cursorStack, verification, buyer, refresh, followKey]);
  const apply = event => { event.preventDefault(); setCursorStack([null]); setFilters({ ...draft }); };
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const registrations = data?.registrations || {}, orders = data?.orders || {}, activity = data?.activity || {};
  const events = Object.fromEntries((activity.events || []).map(value => [value._id, value]));
  const stages = [['Product lists viewed', 'product_list_viewed'], ['Product details viewed', 'product_viewed'], ['Confirmed add to cart', 'cart_item_added'], ['Cart viewed', 'cart_viewed'], ['Checkout started', 'checkout_started'], ['Order placed with tracking', 'order_created']];
  const maxStage = Math.max(1, ...stages.map(([, name]) => events[name]?.customers || 0));
  const flow = activity.flowConversion?.[0];
  const campaigns = [...new Set([...(data?.collection?.campaignIds || []), ...(activity.campaigns || []).map(value => value._id), ...(draft.campaign !== 'all' && draft.campaign !== 'unknown' ? [draft.campaign] : [])])];
  return <main className="customer-analytics">
    <header className="ca-header"><div><p className="ca-eyebrow">CUSTOMER GROWTH</p><h1>Customer Analytics</h1><p>Understand product demand and the path from registration to purchase.</p></div><button className="ca-secondary" onClick={() => setRefresh(value => value + 1)} disabled={loading}>Refresh</button></header>
    <form className="ca-filters" onSubmit={apply} aria-label="Analytics filters">
      <label>Date preset<select defaultValue="custom" onChange={event => { if (event.target.value !== 'custom') setDraft(previous => ({ ...previous, ...analyticsRange(event.target.value) })); }}><option value="custom">Custom range</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label>
      <label>From<input type="date" required value={draft.from} max={draft.to} onChange={event => update('from', event.target.value)} /></label>
      <label>To<input type="date" required value={draft.to} min={draft.from} max={analyticsDay()} onChange={event => update('to', event.target.value)} /></label>
      <label>Customer group<select value={draft.group} onChange={event => update('group', event.target.value)}><option value="wholesale">Wholesale</option><option value="retail">Retail</option><option value="all">All groups</option><option value="unknown">Unmapped</option></select></label>
      <label>Platform<select value={draft.platform} onChange={event => update('platform', event.target.value)}><option value="all">All platforms</option><option value="android">Android</option><option value="web">Web</option><option value="unknown">Unknown</option></select></label>
      <label>Campaign<select value={draft.campaign} onChange={event => update('campaign', event.target.value)}><option value="all">All campaigns</option><option value="unknown">Unknown / unattributed</option>{campaigns.map(id => <option key={id}>{id}</option>)}</select></label>
      <button className="ca-primary" disabled={loading}>Apply filters</button>
    </form>
    <p className="ca-period">Business dates: Asia/Beirut · Maximum 90 days · {filters.group === 'wholesale' ? 'Wholesale conversion is prioritized' : 'Selected customer group'}</p>
    <div className="ca-tabs" role="tablist" aria-label="Customer analytics sections"><button role="tab" aria-selected={tab === 'overview'} onClick={() => setTab('overview')}>Conversion overview</button><button role="tab" aria-selected={tab === 'products'} onClick={() => setTab('products')}>Product Performance</button><button role="tab" aria-selected={tab === 'carts'} onClick={() => setTab('carts')}>Cart lifecycle</button><button role="tab" aria-selected={tab === 'followup'} onClick={() => setTab('followup')}>Customer follow-up</button></div>
    {error && <div role="alert" className="ca-error">{error}</div>}
    {loading && <div role="status" className="ca-empty">Loading customer analytics…</div>}
    {!loading && data && <>
      <aside className={`ca-notice ${data.collection.enabled ? '' : 'ca-notice-paused'}`}><strong>{data.collection.enabled ? 'Optional collection is enabled for consenting customers' : 'Behavioral collection is disabled'}</strong><span>{data.collection.enabled ? `Raw activity retention: ${data.collection.retentionDays} days. Instrumented activity represents customers who opted in.` : 'Registration and order records remain available. Historical browsing, platform and campaign data may be unknown.'}</span></aside>
      {tab === 'overview' ? <>
        <AnalyticsFunnel key={JSON.stringify(filters)} filters={filters} refresh={refresh} />
        <section className="ca-panel"><h2>Shopping and sales</h2><div className="ca-observation"><span>Product views</span><b>{events.product_viewed ? count(events.product_viewed.events) : 'Unavailable'}</b><span>Registered product viewers</span><b>{events.product_viewed ? count(events.product_viewed.customers) : 'Unavailable'}</b><span>Confirmed add / increase events</span><b>{events.cart_item_added ? count(events.cart_item_added.events) : 'Unavailable'}</b><span>Checkout starts</span><b>{events.checkout_started ? count(events.checkout_started.events) : 'Unavailable'}</b><span>Non-cancelled booked order value</span><b>{orders.bookedRevenueCents == null || orders.unknownBookedOrders > 0 ? 'Unavailable' : `$${(orders.bookedRevenueCents / 100).toFixed(2)}`}</b></div><p className="ca-help">Order value includes persisted order discounts and delivery; it is not payment collected. {orders.unknownBookedOrders > 0 && `${count(orders.unknownBookedOrders)} historical orders lack a trustworthy total. `}Detailed Product Performance shows merchandise line value separately. Independent event counts above are not conversion rates.</p></section>
        <section className="ca-metrics" aria-label="Registration and order metrics">
          <Metric label="Registration requests" value={count(registrations.requested)} detail="Accounts requested during the selected period" />
          <Metric label="Pending verification" value={count(registrations.pending)} detail="Requested in period; not yet phone verified" />
          <Metric label="Verified registrations" value={count(registrations.completedInPeriod)} detail="Actual verification completed in period" />
          <Metric label="Registered, never ordered" value={count(registrations.neverOrdered)} detail="Selected registration cohort; retained order history" accent />
          <Metric label="Orders placed" value={count(orders.placed)} detail="Authoritative committed orders in period" />
          <Metric label="First orders" value={count(orders.first)} detail="First retained placement per linked customer" accent />
          <Metric label="Repeat orders" value={count(orders.repeat)} detail="A prior retained placement exists" />
          <Metric label="Delivered now" value={count(orders.deliveredNow)} detail="Orders placed in period, currently Delivered" />
        </section>
        <div className="ca-grid">
          <section className="ca-panel"><div className="ca-section-title"><h2>Observed activity by stage</h2><span>Distinct registered customers</span></div>
            <p className="ca-help">Stages can be skipped. These counts describe consented activity; the first-order cohorts use backend records.</p>
            <div className="ca-funnel">{stages.map(([label, name]) => <div className="ca-stage" key={name}><div><span>{label}</span><strong>{count(events[name]?.customers)}</strong></div><div className="ca-track"><i style={{ width: `${100 * (events[name]?.customers || 0) / maxStage}%` }} /></div></div>)}</div>
            <div className="ca-flow"><span>Observed checkout flows converted</span><strong>{conversion(flow?.converted || 0, flow?.started || 0)}</strong><small>{count(flow?.converted)} of {count(flow?.started)} started flows linked to a confirmed order in this period</small></div>
          </section>
          <section className="ca-panel"><h2>First-order conversion</h2><p className="ca-help">Verified customers from the selected registration cohort, with complete observation windows. First placement is confirmed by the backend.</p><Cohort days={7} registrations={registrations} /><Cohort days={30} registrations={registrations} />
            <div className="ca-observation"><span>Observed sessions</span><b>{count(activity.sessions?.[0]?.count)}</b><span>Active registered customers</span><b>{count(activity.active?.[0]?.count)}</b><span>Anonymous consent identifiers</span><b>{count(activity.anonymous?.[0]?.count)}</b></div>
            <p className="ca-help">Anonymous identifiers are not unique people. Sessions belong to one app installation or Web tab and expire after 30 minutes of inactivity.</p>
          </section>
        </div>
        <section className="ca-panel"><h2>Checkout friction</h2><p className="ca-help">Safe reason codes only. Client blocks and server rejections are shown separately; timeouts remain unconfirmed outcomes.</p>
          {!activity.failures?.length ? <div className="ca-empty">No recorded checkout issues for these filters.</div> : <div className="ca-table-scroll"><table><thead><tr><th>Reason</th><th>Recorded by</th><th>Stage</th><th>Occurrences</th></tr></thead><tbody>{activity.failures.map(value => <tr key={`${value._id.reason}:${value._id.source}:${value._id.stage}`}><td>{analyticsReason(value._id.reason)}</td><td>{value._id.source === 'client' ? 'Customer app' : 'Backend'}</td><td>{value._id.stage}</td><td>{count(value.count)}</td></tr>)}</tbody></table></div>}
        </section>
        <section className="ca-panel ca-quality"><h2>Coverage and definitions</h2><p>{count(registrations.verifiedWithoutTimestamp)} verified accounts in this cohort have an unknown historical verification time. {count(orders.unknownPlatform)} orders have unknown platform context. {count(orders.unknownBuyer)} orders cannot be classified as first/repeat.</p><ul>{data.limitations.map(note => <li key={note}>{note}</li>)}</ul><p>Last order-event reconciliation: {analyticsDate(data.collection.lastReconciledAt)} · Updated {analyticsDate(data.generatedAt)}</p></section>
      </> : tab === 'products' ? <AnalyticsProducts key={JSON.stringify(filters)} filters={filters} refresh={refresh} /> : tab === 'carts' ? <AnalyticsCarts key={JSON.stringify(filters)} filters={filters} refresh={refresh} /> : <section className="ca-panel">
        <h2>Customers needing attention</h2><p className="ca-help">Registrations in the selected period. This view summarizes activity and current saved carts; it does not authorize outreach.</p>
        {!data.followupAllowed ? <div className="ca-empty">Customer follow-up requires explicit staff permission. Contact the account administrator.</div> : <>
          <div className="ca-follow-filters"><label>Orders<select value={buyer} onChange={event => { setBuyer(event.target.value); setCursorStack([null]); }}><option value="never">Never ordered</option><option value="all">All customers</option></select></label><label>Verification<select value={verification} onChange={event => { setVerification(event.target.value); setCursorStack([null]); }}><option value="all">All statuses</option><option value="pending">Pending</option><option value="verified">Verified</option></select></label></div>
          {followLoading && <p role="status">Loading follow-up…</p>}{followError && <p role="alert" className="ca-error">{followError}</p>}
          {!followLoading && !followError && followup && <>
            {!followup.customers.length ? <div className="ca-empty">No customers match these filters.</div> : <div className="ca-table-scroll"><table><thead><tr><th>Customer</th><th>Registration</th><th>Recent activity</th><th>Saved cart</th><th>Checkout issue</th></tr></thead><tbody>{followup.customers.map(customer => <tr key={customer.id}>
              <td><strong>{customer.name || 'Customer'}</strong><span className="ca-cell-detail">{customer.phone}</span><span className="ca-badge">{customer.group}</span><span className="ca-cell-detail">{customer.platform} · {customer.campaignId || 'Unattributed'}</span></td>
              <td><span className={`ca-badge ${customer.verified ? 'ca-badge-green' : 'ca-badge-amber'}`}>{customer.verified ? 'Verified' : 'Pending verification'}</span><span className="ca-cell-detail">Requested {analyticsDate(customer.registeredAt)}</span><span className="ca-cell-detail">Verified {analyticsDate(customer.verifiedAt)}</span><span className="ca-cell-detail">{count(customer.orders.count)} retained orders</span></td>
              <td>{customer.activity ? <><span>{analyticsDate(customer.activity.lastActivity)}</span><span className="ca-cell-detail">{[customer.activity.viewedProducts && 'Viewed products', customer.activity.addedToCart && 'Added to cart', customer.activity.startedCheckout && 'Started checkout'].filter(Boolean).join(' · ') || 'Activity recorded'}</span></> : 'Unknown / not tracked'}</td>
              <td>{customer.savedCart ? <><strong>{count(customer.savedCart.lines)} lines · {count(customer.savedCart.units)} units</strong><span className="ca-cell-detail">Updated {analyticsDate(customer.savedCart.updatedAt)}</span>{customer.suspectedCartAbandonment && <span className="ca-badge ca-badge-amber">Possible abandonment</span>}</> : 'No saved cart'}</td>
              <td>{customer.lastBlock ? <><span>{analyticsReason(customer.lastBlock.reason)}</span><span className="ca-cell-detail">{analyticsDate(customer.lastBlock.at)}</span></> : 'No recorded issue'}{customer.suspectedCheckoutAbandonment && <span className="ca-badge ca-badge-amber">Checkout unfinished</span>}</td>
            </tr>)}</tbody></table></div>}
            <nav className="ca-pagination" aria-label="Follow-up pages"><button className="ca-secondary" disabled={cursorStack.length === 1} onClick={() => setCursorStack(values => values.slice(0, -1))}>Previous</button><span>Page {cursorStack.length} · Up to 25 customers</span><button className="ca-secondary" disabled={!followup.nextCursor} onClick={() => setCursorStack(values => [...values, followup.nextCursor])}>Next</button></nav><p className="ca-help">{followup.note}</p>
          </>}
        </>}
      </section>}
    </>}
  </main>;
}
