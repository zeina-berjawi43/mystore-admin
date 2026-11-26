import { useEffect, useRef, useState } from 'react';
import api from '../utils/admin-api';
import { getToken } from '../utils/auth';
import './CostPricing.css';
const API = 'https://mystore-backend-u6ey.onrender.com/intelligence';
export default function CostPricing({ selling, cost, onChange, onBusy, disabled }) {
  const [markup, setMarkup] = useState(''), [notice, setNotice] = useState(''), [calculated, setCalculated] = useState(''), [base, setBase] = useState('');
  const recent = useRef(['selling']), revision = useRef(0), timer = useRef(null);
  const lifetime = useRef({ active: true });
  const initial = useRef({ cost: String(cost), selling: String(selling), markup: '' });
  useEffect(() => {
    let active = true; const guard = lifetime.current; guard.active = true;
    const headers = { Authorization: `Bearer ${getToken()}` };
    api.get(`${API}/config`, { headers }).then(async r => {
      if (!active) return; setBase(r.data.baseClass?.name || 'Unconfigured');
      if (r.data.baseIssue) { setNotice(r.data.baseIssue); return; }
      if (initial.current.cost && initial.current.selling) { const result = await api.post(`${API}/pricing`, { values: initial.current, recent: ['selling', 'cost'] }, { headers }); if (active && revision.current === 0) { setMarkup(result.data.value || ''); setCalculated('markup'); } }
    }).catch(() => { if (active) setBase('Unavailable'); });
    return () => { active = false; guard.active = false; clearTimeout(timer.current); };
  }, []);
  const edit = (field, value) => {
    const values = { selling: String(selling), cost: String(cost), markup, [field]: value };
    if (field === 'markup') setMarkup(value); else onChange({ price: values.selling, costPrice: values.cost });
    recent.current = [...recent.current.filter(k => k !== field), field].slice(-2);
    const id = ++revision.current; clearTimeout(timer.current); setCalculated(''); setNotice('');
    if (recent.current.length < 2 || recent.current.some(k => values[k] === '' || /\.$/.test(values[k]))) { if (field === 'cost' && value === '') setMarkup(''); onBusy(false); return; }
    onBusy(true);
    timer.current = setTimeout(async () => {
      try {
        const r = await api.post(`${API}/pricing`, { values, recent: recent.current }, { headers: { Authorization: `Bearer ${getToken()}` } });
        if (id !== revision.current || !lifetime.current.active) return;
        if (r.data.value != null) { values[r.data.field] = r.data.value; setMarkup(values.markup); onChange({ price: values.selling, costPrice: values.cost }); setCalculated(r.data.field); }
        setNotice(r.data.warning || ''); onBusy(false);
      } catch (error) { if (id === revision.current && lifetime.current.active) { setNotice(error.response?.data?.message || 'Calculator unavailable. Retry the edit before saving.'); onBusy(true); } }
    }, 300);
  };
  return <fieldset className="cost-pricing" disabled={disabled}><legend>Base pricing · {base || 'Loading class…'}</legend><div className="cost-pricing-fields">{[['cost', 'Cost ($)', cost], ['markup', 'Profit (%)', markup], ['selling', 'Selling Price ($)', selling]].map(([field, label, value]) => <label key={field} className={calculated === field ? 'calculated' : ''}>{label}<input type="text" inputMode="decimal" value={value} onChange={e => edit(field, e.target.value)} aria-label={label} /></label>)}</div><small>Profit is markup on cost, not gross margin. Edit any two fields; changes apply only on Save. Cost is optional.</small>{notice && <p role="status">{notice}</p>}</fieldset>;
}
