// Transactions (/app/transactions): V2.1 TRANSACTIONS section. Saved history newest first (F2), search and
// filters (F4), and the entry points to edit and delete (F3). Filters only change this list; the totals on
// every other screen always use all records.
//
// RUVIA-005E: pages (25 / 50 / 100 records), selection and bulk actions. A selection is made of exact record ids
// and only ever covers records the user can see in the filtered list: "Select all matching" takes every record
// that matches the filters (on all pages), never hidden ones; changing the filters clears the selection and says
// so. Deleting a selection removes those ids only, after a confirmation, with Undo.
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { filterTx } from '../../lib/finance/ledger';
import { inr } from '../../lib/finance/money';
import { toCSVExport } from '../../lib/import/csv';
import { PageHeader } from './PageHeader';
import { SampleNotice, TxRow } from './parts';
import { filterView, impact, txView, type Filters } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

const dataUri = (mime: string, s: string) => 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(s);
const PAGE_SIZES = [25, 50, 100] as const;
const txWord = (n: number) => n + (n === 1 ? ' transaction' : ' transactions');

/** The header checkbox of the table: ticked, empty or mixed (some on this page). */
function PageCheckbox({ state, label, onChange }: { state: 'all' | 'some' | 'none'; label: string; onChange: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = state === 'some'; }, [state]);
  return <input ref={ref} type="checkbox" className="ck" checked={state === 'all'} onChange={onChange} aria-label={label} />;
}

export function TransactionsScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const F = ui.filters;
  const rows = filterTx(ledger.derived.sorted, F, ledger.today);
  const batchName = F.batch ? ledger.derived.batches.find((b) => b.id === F.batch)?.name || '' : '';
  const fv = filterView(F, rows.length, ledger.txs.length, batchName);
  const noTx = ledger.txs.length === 0;

  // ---- pages ----
  const [size, setSize] = useState<number>(50);
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const cur = Math.min(page, pages);
  const first = (cur - 1) * size;
  const pageRows = rows.slice(first, first + size);
  const views = pageRows.map((t) => ({ t, v: txView(t, ui.newId) }));

  // ---- selection ----
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [selecting, setSelecting] = useState(false); // phone: the list shows checkboxes
  const [note, setNote] = useState('');
  // A different filter shows a different list: start again on page 1, and never keep hidden records selected.
  const sig = JSON.stringify(F);
  const [prevSig, setPrevSig] = useState(sig);
  const [allAfterReset, setAllAfterReset] = useState(false);
  if (sig !== prevSig) {
    setPrevSig(sig);
    setPage(1);
    if (allAfterReset) { setAllAfterReset(false); setPicked(new Set(rows.map((t) => t.id))); setNote(''); }
    else if (picked.size) { setPicked(new Set()); setNote('Selection cleared because the filters changed.'); }
  }
  // Only records that exist and match the filters count (a record deleted elsewhere drops out by itself).
  const sel = rows.filter((t) => picked.has(t.id));
  const n = sel.length;
  const onPage = pageRows.filter((t) => picked.has(t.id)).length;
  const pageState: 'all' | 'some' | 'none' = !onPage ? 'none' : onPage === pageRows.length ? 'all' : 'some';
  const allMatching = n > 0 && n === rows.length;

  const toggle = (id: string) => { setNote(''); setPicked((p) => { const q = new Set(p); if (q.has(id)) q.delete(id); else q.add(id); return q; }); };
  const setMany = (ids: string[], on: boolean) => { setNote(''); setPicked((p) => { const q = new Set(p); ids.forEach((id) => (on ? q.add(id) : q.delete(id))); return q; }); };
  const clearSel = () => { setPicked(new Set()); setNote(''); };
  const done = () => { clearSel(); setSelecting(false); };
  // Explicit: the filters are cleared first and then every record is selected, so nothing selected is ever hidden.
  const selectAllHistory = () => { setAllAfterReset(true); ui.clearFilters(); };
  const m = impact(sel);
  const withSamples = m.samples > 0;
  const showBar = n > 0 || selecting;
  const filtered = fv.active;

  return (
    <>
      <PageHeader title="Transactions" sub="Every rupee, accounted for." acts={<><button className="btn g" onClick={() => ui.go('/app/capture')}>Import</button><button className="btn" onClick={ui.openAdd}><Icon name="plus" size={16} strokeWidth={1.8} square={false} />Add transaction</button></>} />
      <SampleNotice showOnly />
      <section className="fbar" aria-label="Search and filters">
        <div className="frow">
          <div className="fld"><label htmlFor="f-q">Search</label><input id="f-q" type="search" placeholder="Notes or categories" value={F.q} onChange={(e) => ui.setFilter({ q: e.target.value })} /></div>
          <div className="fld"><label htmlFor="f-cat">Category</label>
            <select id="f-cat" value={F.category} onChange={(e) => ui.setFilter({ category: e.target.value })}>
              <option value="all">All categories</option>
              <optgroup label="Money in"><option value="Pocket money">Pocket money</option><option value="Gifts">Gifts</option><option value="Rewards">Rewards</option><option value="Other income">Other income</option></optgroup>
              <optgroup label="Money out"><option value="Food and snacks">Food and snacks</option><option value="Travel">Travel</option><option value="Books and education">Books and education</option><option value="Entertainment">Entertainment</option><option value="Shopping">Shopping</option><option value="Subscriptions">Subscriptions</option><option value="Other expenses">Other expenses</option></optgroup>
            </select>
          </div>
          <div className="fld"><label htmlFor="f-range">Date</label>
            <select id="f-range" value={F.range} onChange={(e) => ui.setFilter({ range: e.target.value as Filters['range'] })}>
              <option value="all">All time</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="month">This month</option><option value="custom">Custom range</option>
            </select>
          </div>
        </div>
        {fv.custom && (
          <div className="custom">
            <div className="fld"><label htmlFor="f-from">From</label><input id="f-from" type="date" value={F.from} max={ledger.today} onChange={(e) => ui.setFilter({ from: e.target.value })} /></div>
            <div className="fld"><label htmlFor="f-to">To</label><input id="f-to" type="date" value={F.to} max={ledger.today} onChange={(e) => ui.setFilter({ to: e.target.value })} /></div>
          </div>
        )}
        <div className="frow2" aria-live="polite">
          {fv.types.map((ty) => <button key={ty.value} className="chip" aria-pressed={ty.pressed === 'true'} onClick={() => ui.setFilter({ type: ty.value })}>{ty.label}</button>)}
          <span className="sep"></span>
          <span className="mono"><b data-testid="tx-count">{fv.countText}</b></span>
          {fv.active && <button className="btn s" onClick={ui.clearFilters}>Clear filters</button>}
          {fv.some && !selecting && <button className="btn s sel-m" onClick={() => setSelecting(true)}>Select</button>}
        </div>
        {fv.chips.length > 0 && (
          <div className="frow2" role="group" aria-label="Active filters">
            {fv.chips.map((c) => <button key={c.aria} className="chip" onClick={() => ui.setFilter(c.clear)} aria-label={c.aria + ': ' + c.label}>{c.label}<Icon name="x" size={12} strokeWidth={2} square={false} /></button>)}
          </div>
        )}
      </section>
      <p className="mono mut" style={{ marginTop: '-12px' }}>Filters change this list only. Overview totals always include every record.</p>
      {note && !n && <p className="mono mut" role="status" style={{ marginTop: '-12px' }}>{note}</p>}
      {noTx && <div className="empty"><h2>No transactions yet</h2><p>An empty ledger is a starting point, not an error. Add what you received or spent today.</p><div className="acts"><button className="btn" onClick={ui.openAdd}>Add transaction</button><button className="btn g" onClick={() => ui.go('/app/capture')}>Import a CSV</button><button className="btn s" onClick={ui.loadSample}>Load sample data</button></div></div>}
      {fv.none && <div className="empty"><h2>{fv.noneTitle}</h2><p>{fv.noneMsg}</p><div className="acts"><button className="btn g" onClick={ui.clearFilters}>Clear filters</button></div></div>}
      {fv.some && (
        <>
          {showBar && (
            <section className="lbar" aria-label="Selected transactions">
              <p className="lb-n" role="status"><b data-testid="sel-count">{n ? txWord(n) + ' selected' : 'Tick the records to select'}</b>
                {n > 0 && pageState === 'all' && !allMatching && <span className="mut"> {onPage === n ? 'All ' + onPage + ' on this page.' : ''}</span>}
                {n > 0 && allMatching && <span className="mut"> {filtered ? 'All ' + rows.length + ' matching the filters.' : 'Your whole history.'}</span>}
                {n > 0 && <span className="lb-sum mono"> <span>In {inr(m.inP, { paise: true })}</span> · <span>Out {inr(m.outP, { paise: true })}</span> · <span>Net {inr(m.net, { sign: true, paise: true })}</span></span>}
              </p>
              <div className="lb-acts">
                {n > 0 && !allMatching && <button className="btn s" onClick={() => setMany(rows.map((t) => t.id), true)}>{filtered ? 'Select all ' + rows.length + ' matching' : 'Select all ' + txWord(rows.length)}</button>}
                {n > 0 && allMatching && filtered && rows.length < ledger.txs.length && <button className="btn s" onClick={selectAllHistory}>Select all {ledger.txs.length} in your history</button>}
                {n > 0 && <a className="btn s" href={dataUri('text/csv', toCSVExport(sel, withSamples ? { withSource: true } : undefined))} download="ruvia-selected-transactions.csv">Export selected</a>}
                {n > 0 && <button className="btn s bad" onClick={() => ui.askDeleteMany(sel.map((t) => t.id), done)}>Delete selected</button>}
                {n > 0 && <button className="btn s g" onClick={clearSel}>Clear selection</button>}
                {selecting && <button className="btn s g sel-m" onClick={done}>Done</button>}
              </div>
            </section>
          )}
          <div className="t-wrap scroll-x">
            <table className="t">
              <thead><tr>
                <th scope="col" style={{ width: '4%' }}><PageCheckbox state={pageState} label={'Select all ' + pageRows.length + ' on this page'} onChange={() => setMany(pageRows.map((t) => t.id), pageState !== 'all')} /></th>
                <th scope="col" style={{ width: '13%' }}>Date</th><th scope="col" style={{ width: '28%' }}>Description</th><th scope="col" style={{ width: '21%' }}>Category</th><th scope="col" style={{ width: '11%' }}>Type</th><th scope="col" className="r" style={{ width: '13%' }}>Amount</th><th scope="col" className="r" style={{ width: '10%' }}><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {views.map(({ t, v }) => (
                  <tr key={t.id} className={[v.trCls, picked.has(t.id) ? 'picked' : ''].filter(Boolean).join(' ') || undefined}>
                    <td><input type="checkbox" className="ck" checked={picked.has(t.id)} onChange={() => toggle(t.id)} aria-label={'Select ' + v.title + ', ' + v.dateText + ', ' + v.amtText} /></td>
                    <td className="num mono" style={{ whiteSpace: 'nowrap' }}>{v.dateText}</td>
                    <td><button className="desc" onClick={() => ui.openDetail(t.id)}>{v.title}</button>{v.sample && <span className="smp">SAMPLE</span>}</td>
                    <td><span className="cat"><span className={v.iconCls}><Icon name={v.icon} size={14} round /></span>{v.category}</span></td>
                    <td><span className="mono">{v.typeText}</span></td>
                    <td className="r num"><span className={v.amtCls}>{v.amtText}</span></td>
                    <td className="r"><div className="ra">
                      <button className="ib" onClick={() => ui.openEdit(t)} aria-label={v.editAria}><Icon name="edit" size={15} round /></button>
                      <button className="ib" onClick={() => ui.askDelete(t)} aria-label={v.delAria}><Icon name="trash" size={15} round /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="txlist rows">
            {/* RUVIA-005C: the phone list labels samples too (it did not before; the table and Overview did). */}
            {views.map(({ t, v }) => <TxRow key={t.id} t={v} onOpen={() => ui.openDetail(t.id)} withSample select={selecting ? { checked: picked.has(t.id), onToggle: () => toggle(t.id) } : undefined} />)}
          </div>
          <nav className="pager" aria-label="Pages">
            <span className="mono mut" data-testid="page-info">{rows.length > size ? (first + 1) + '–' + (first + pageRows.length) + ' of ' + rows.length : rows.length === 1 ? '1 record' : rows.length + ' records'}</span>
            <label className="mono mut pg-size">Per page <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }} aria-label="Records per page">{PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
            {pages > 1 && (
              <span className="pg">
                <button className="btn s g" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Previous</button>
                <span className="mono" aria-live="polite">Page {cur} of {pages}</span>
                <button className="btn s g" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next</button>
              </span>
            )}
            <span className="sep"></span>
            <button className="btn s g" onClick={ui.askClearHistory}>Clear history</button>
          </nav>
        </>
      )}
    </>
  );
}
