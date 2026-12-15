// Transactions (/app/transactions): V2.1 TRANSACTIONS section. Saved history newest first (F2), search and
// filters (F4), and the entry points to edit and delete (F3). Filters only change this list; the totals on
// every other screen always use all records.
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { filterTx } from '../../lib/finance/ledger';
import { PageHeader } from './PageHeader';
import { SampleNotice, TxRow } from './parts';
import { filterView, txView, type Filters } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

export function TransactionsScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const F = ui.filters;
  const rows = filterTx(ledger.derived.sorted, F, ledger.today);
  const fv = filterView(F, rows.length, ledger.txs.length);
  const views = rows.map((t) => ({ t, v: txView(t, ui.newId) }));
  const noTx = ledger.txs.length === 0;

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
        </div>
        {fv.chips.length > 0 && (
          <div className="frow2" role="group" aria-label="Active filters">
            {fv.chips.map((c) => <button key={c.aria} className="chip" onClick={() => ui.setFilter(c.clear)} aria-label={c.aria + ': ' + c.label}>{c.label}<Icon name="x" size={12} strokeWidth={2} square={false} /></button>)}
          </div>
        )}
      </section>
      <p className="mono mut" style={{ marginTop: '-12px' }}>Filters change this list only. Overview totals always include every record.</p>
      {noTx && <div className="empty"><h2>No transactions yet</h2><p>An empty ledger is a starting point, not an error. Add what you received or spent today.</p><div className="acts"><button className="btn" onClick={ui.openAdd}>Add transaction</button><button className="btn g" onClick={() => ui.go('/app/capture')}>Import a CSV</button><button className="btn s" onClick={ui.loadSample}>Load sample data</button></div></div>}
      {fv.none && <div className="empty"><h2>{fv.noneTitle}</h2><p>{fv.noneMsg}</p><div className="acts"><button className="btn g" onClick={ui.clearFilters}>Clear filters</button></div></div>}
      {fv.some && (
        <>
          <div className="t-wrap scroll-x">
            <table className="t">
              <thead><tr><th scope="col" style={{ width: '13%' }}>Date</th><th scope="col" style={{ width: '31%' }}>Description</th><th scope="col" style={{ width: '22%' }}>Category</th><th scope="col" style={{ width: '11%' }}>Type</th><th scope="col" className="r" style={{ width: '13%' }}>Amount</th><th scope="col" className="r" style={{ width: '10%' }}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {views.map(({ t, v }) => (
                  <tr key={t.id} className={v.trCls || undefined}>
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
            {views.map(({ t, v }) => <TxRow key={t.id} t={v} onOpen={() => ui.openDetail(t.id)} withSample />)}
          </div>
        </>
      )}
    </>
  );
}
