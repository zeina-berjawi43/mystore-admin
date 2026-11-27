import { useEffect, useRef, useState } from 'react';
import api from '../utils/admin-api';
import { getToken } from '../utils/auth';
import { BELOW_COST, partial, pricingInputs } from '../utils/cost-pricing';
import './CostPricing.css';
const API = 'https://mystore-backend-u6ey.onrender.com/intelligence';
const money = value => `$${Number(value).toFixed(2)}`;
export default function CostPricing({ selling, cost, discount = 0, onChange, onBusy, onFloor, disabled }) {
  const [markup, setMarkup] = useState(''), [notice, setNotice] = useState(''), [calculated, setCalculated] = useState(''), [base, setBase] = useState(''), [floor, setFloor] = useState(null);
  const anchor = useRef(String(cost ?? '') !== '' ? 'markup' : 'selling'), revision = useRef(0), timer = useRef(null);
  const lifetime = useRef({ active: true });
  const initial = useRef({ cost: String(cost), selling: String(selling), markup: '' });
  // An established product keeps its percentage on Cost edits, so editing waits until that percentage is known.
  const [ready, setReady] = useState(() => !(String(cost ?? '') !== '' && String(selling ?? '') !== ''));
  useEffect(() => {
    let active = true; const guard = lifetime.current; guard.active = true;
    const headers = { Authorization: `Bearer ${getToken()}` };
    api.get(`${API}/config`, { headers }).then(async r => {
      if (!active) return; setBase(r.data.baseClass?.name || 'Unconfigured');
      if (r.data.baseIssue) { setNotice(r.data.baseIssue); return; }
      if (initial.current.cost && initial.current.selling) { const result = await api.post(`${API}/pricing`, { values: initial.current, recent: ['cost', 'selling'] }, { headers }); if (active && revision.current === 0) { setMarkup(result.data.value || ''); setCalculated('markup'); if (result.data.belowCost) setNotice(`${BELOW_COST} This saved price is below cost; correct it before changing pricing.`); } }
    }).catch(() => { if (active) { setBase('Unavailable'); setNotice('Calculator unavailable. Changing Cost will keep the selling price until it reconnects.'); } }).finally(() => { if (active) setReady(true); });
    return () => { active = false; guard.active = false; clearTimeout(timer.current); };
  }, []);
  // Final price of EVERY class (product discount included) from the authoritative server pricing
  // engine, re-checked whenever price, cost or discount change. The backend still enforces on Save.
  useEffect(() => {
    if (!ready) return undefined;
    const timeout = setTimeout(() => {
      const price = String(selling ?? ''), costValue = String(cost ?? ''), off = String(discount ?? '');
      if (partial(price) || partial(costValue)) { setFloor(null); onFloor?.(''); return; }
      api.post(`${API}/pricing/floor`, { price, discount: off === '' ? '0' : off, cost: costValue }, { headers: { Authorization: `Bearer ${getToken()}` } })
        .then(r => { setFloor(r.data); onFloor?.(r.data.below.length ? `${BELOW_COST} Below cost: ${r.data.below.map(b => `${b.name} ${money(b.price)}`).join(', ')}.` : ''); })
        .catch(() => { setFloor(null); onFloor?.(''); });
    }, 350);
    return () => clearTimeout(timeout);
  }, [selling, cost, discount, ready, onFloor]);
  const edit = (field, value) => {
    const values = { selling: String(selling), cost: String(cost), markup, [field]: value };
    if (field !== 'cost') anchor.current = field;
    // The intent tells the backend whether a resent price was explicitly kept (keepPrice) or derived.
    const intent = () => (anchor.current === 'selling' ? 'keepPrice' : 'keepMarkup');
    if (field === 'markup') setMarkup(value); else onChange({ price: values.selling, costPrice: values.cost, pricingIntent: intent() });
    const inputs = pricingInputs(field, anchor.current, values);
    const id = ++revision.current; clearTimeout(timer.current); setCalculated(''); setNotice('');
    if (field === 'cost' && value === '') { setMarkup(''); onBusy(false); return; } // Cost removed: nothing to derive; price is kept.
    if (!inputs || inputs.some(k => partial(values[k]))) {
      if (field !== 'cost' && partial(values.cost)) setNotice('Enter the purchase cost first. Cost is never calculated from price and percentage.');
      onBusy(false); return;
    }
    onBusy(true);
    timer.current = setTimeout(async () => {
      try {
        const r = await api.post(`${API}/pricing`, { values, recent: inputs }, { headers: { Authorization: `Bearer ${getToken()}` } });
        if (id !== revision.current || !lifetime.current.active) return;
        if (r.data.value != null) { values[r.data.field] = r.data.value; setMarkup(values.markup); onChange({ price: values.selling, costPrice: values.cost, pricingIntent: intent() }); setCalculated(r.data.field); }
        // Below cost blocks Save; nothing is silently raised or changed to make it valid.
        if (r.data.belowCost) { setNotice(BELOW_COST); onBusy(true); return; }
        setNotice(r.data.warning || ''); onBusy(false);
      } catch (error) { if (id === revision.current && lifetime.current.active) { setNotice(error.response?.data?.message || 'Calculator unavailable. Retry the edit before saving.'); onBusy(true); } }
    }, 300);
  };
  return <fieldset className="cost-pricing" disabled={disabled || !ready} aria-busy={!ready}><legend>Base pricing · {base || 'Loading class…'}{!ready && ' · loading current profit %…'}</legend>
    <div className="cost-pricing-fields">{[['cost', 'Cost ($)', cost], ['markup', 'Profit (%)', markup], ['selling', 'Selling Price ($)', selling]].map(([field, label, value]) => <label key={field} className={calculated === field ? 'calculated' : ''}>{label}<input type="text" inputMode="decimal" value={value} onChange={e => edit(field, e.target.value)} aria-label={label} /></label>)}</div>
    <small>Profit is markup on cost, not gross margin. Cost is always entered manually. Changing Cost keeps the profit % and updates the selling price; changing profit % or selling price updates the other. Changes apply only on Save.</small>
    {notice && <p role="status" className={notice.startsWith(BELOW_COST) ? 'cost-pricing-error' : ''}>{notice}</p>}
    {floor?.prices?.length > 0 && <div className="cost-pricing-classes" aria-label="Final price by class"><span>Final price by class (incl. discount):</span>{floor.prices.map(p => { const low = floor.below.some(b => b.id === p.id); return <span key={p.id} className={low ? 'below' : ''}>{p.name} {money(p.price)}{low ? ' — below cost' : ''}</span>; })}</div>}
    {floor?.below?.length > 0 && <p role="alert" className="cost-pricing-error">{BELOW_COST} Below cost: {floor.below.map(b => `${b.name} ${money(b.price)}`).join(', ')}. Change the price, profit % or discount — the cost is not changed automatically.</p>}
  </fieldset>;
}
