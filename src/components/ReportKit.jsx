// Small shared building blocks for the two analytics sections (no chart library).
import { formatCell, label } from '../utils/report-format';

export function Kpi({ title, value, detail, accent }) {
  return <article className={`ca-metric${accent ? ' ca-metric-accent' : ''}`}><span>{title}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}

export function Notice({ tone = 'info', title, children }) {
  return <aside className={`ca-notice ca-notice-${tone}`}>{title && <strong>{title}</strong>}<span>{children}</span></aside>;
}

// Single-series magnitude chart: one hue, no legend (the title names the series), native
// hover tooltip per bar, and the data table is always rendered alongside it.
export function BarChart({ title, data, format, horizontal = false, emptyText = 'No data to chart.' }) {
  const values = (data || []).map(d => d.value).filter(v => v != null && Number.isFinite(v));
  if (!values.length) return <p className="ca-help">{emptyText}</p>;
  const max = Math.max(...values, 0) || 1;
  if (horizontal) return <figure className="rk-hbars" aria-label={title}><figcaption>{title}</figcaption>
    {data.map(d => <div className="rk-hbar" key={d.label} title={`${d.label}: ${formatCell(d.value, 'value', { value: format })}`}><span className="rk-hbar-label">{d.label}</span><span className="rk-hbar-track"><i style={{ width: `${Math.max(0, 100 * (d.value || 0) / max)}%` }} /></span><span className="rk-hbar-value">{formatCell(d.value, 'value', { value: format })}</span></div>)}
  </figure>;
  return <figure className="rk-vbars" aria-label={title}><figcaption>{title}</figcaption><div className="rk-vbars-plot">
    {data.map(d => <div className="rk-vbar" key={d.label} title={`${d.label}: ${d.value == null ? 'Undefined (no orders)' : formatCell(d.value, 'value', { value: format })}${d.orders != null ? ` · ${d.orders} order${d.orders === 1 ? '' : 's'}` : ''}`}>
      {d.value == null ? <i className="rk-vbar-gap" /> : <i style={{ height: `${Math.max(d.value > 0 ? 2 : 0, 100 * d.value / max)}%` }} />}
    </div>)}
  </div><div className="rk-vbars-axis"><span>{data[0]?.label}</span><span>{data.at(-1)?.label}</span></div></figure>;
}

// Sortable table. Sorting is requested from the backend so ranking happens BEFORE pagination.
export function ReportTable({ columns, rows, formats, sort, onSort, sortable = true, rowKey = (r, i) => r.id || r.orderId || i, renderCell }) {
  return <div className="ca-table-scroll"><table className="rk-table"><thead><tr>{columns.map(c => <th key={c} aria-sort={sort?.field === c ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}>
    {sortable && onSort ? <button className="rk-sort" onClick={() => onSort(c)}>{label(c)}{sort?.field === c ? (sort.direction === 'asc' ? ' ▲' : ' ▼') : ''}</button> : label(c)}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={rowKey(r, i)}>{columns.map(c => <td key={c} className={typeof r[c] === 'number' ? 'rk-num' : ''}>{renderCell?.(c, r) ?? formatCell(r[c], c, r.format ? { value: r.format } : formats)}</td>)}</tr>)}</tbody></table></div>;
}
