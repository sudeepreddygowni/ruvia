// Capture (/app/capture): V2.1 CAPTURE section. A CSV statement is read in this browser (never uploaded),
// every row is validated with the same rules as manual entry, duplicates are flagged, rows can be fixed or
// unticked, and only confirmed rows are added to the ledger. Notes are shown as plain text.
//
// RUVIA-005E: large statements. The review table has a bounded height with its own scroll and a fixed header,
// shows 50 rows a page, and can be narrowed by status (All / Ready / Need a fix / Duplicates / Excluded samples)
// and by a search; edits and ticks are kept on the rows themselves, so they survive filters and pages. The
// import bar (counts, money preview, Cancel / Import) stays in view at the bottom of the screen. An edited review
// is not lost by accident: leaving the screen, choosing another file or cancelling asks first. Each import is
// remembered (name, time, count) so it can be listed and removed later.
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useBlocker } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { inr } from '../../lib/finance/money';
import { importPreview, type ImportRow } from '../../lib/import/csv';
import { PageHeader } from './PageHeader';
import { batchView, exampleCsv, importMatches, importStatus, importView, revalidateImportRow, selectImportRows, type ImportPatch, type ImportStatus } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

interface ImportState { rows: ImportRow[] | null; fileName: string; error: string | null; errorTitle: string }
const IDLE: ImportState = { rows: null, fileName: '', error: null, errorTitle: '' };
const MAX_CSV_BYTES = 1024 * 1024;
const REPLACE = { title: 'Replace the statement you are reviewing?', body: 'You have changed rows in the statement on screen and nothing from it is saved yet. Opening another file discards that review and your changes.', label: 'Replace', cancel: 'Continue reviewing', danger: true };

const dataUri = (mime: string, s: string) => 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(s);

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('read'));
    r.readAsText(file);
  });
}

const STATUS_TABS: { value: 'all' | ImportStatus; label: string }[] = [
  { value: 'all', label: 'All rows' }, { value: 'ready', label: 'Ready' }, { value: 'bad', label: 'Need a fix' }, { value: 'dup', label: 'Duplicates' }, { value: 'sample', label: 'Excluded samples' },
];
const REVIEW_SIZES = [25, 50, 100];
const DISCARD = { title: 'Discard your import review?', body: 'You have changed rows in this statement and nothing from it is saved yet. Discarding drops the review and your changes; your saved records are not affected.', label: 'Discard import', cancel: 'Continue reviewing', danger: true };

export function CaptureScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const [imp, setImp] = useState<ImportState>(IDLE);
  const iv = importView(imp.rows, ledger.derived.summary.balance);
  // RUVIA-005E: review state (status tab, search, page) and whether the user has changed anything.
  const [tab, setTab] = useState<'all' | ImportStatus>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  // Rows changed while a status tab or search is shown stay in that view until the view changes, so a row being
  // fixed does not vanish from under the cursor the moment it becomes valid.
  const [pinned, setPinned] = useState<Set<number>>(() => new Set());
  const view = (t: 'all' | ImportStatus, text: string) => { setTab(t); setQ(text); setPage(1); setPinned(new Set()); };
  const [size, setSize] = useState(50);
  const [dirty, setDirtyState] = useState(false);
  const dirtyRef = useRef(false); // read by the navigation guard, which must see the newest value
  const setDirty = (v: boolean) => { dirtyRef.current = v; setDirtyState(v); };
  const busy = useRef(false); // blocks a second Import while the first is being saved
  const outRef = useRef<HTMLDivElement>(null);

  const load = (rows: ImportRow[] | null, fileName: string, error: string | null = null, errorTitle = '') => {
    setImp({ rows, fileName, error, errorTitle });
    view('all', ''); setDirty(false);
    if (rows) setLoads((n) => n + 1);
  };
  // On phones the preview is under the file panel: once a statement is shown, bring the preview into view.
  const [loads, setLoads] = useState(0);
  useEffect(() => {
    const el = outRef.current;
    if (loads && el && el.getBoundingClientRect().top > window.innerHeight * 0.6) el.scrollIntoView({ block: 'start' });
  }, [loads]);
  /** Runs `go` at once, or after the user agrees to discard an edited review. */
  const unlessDirty = (go: () => void, text = DISCARD) => {
    if (!dirtyRef.current) { go(); return; }
    ui.confirm(text, () => { ui.closeModal(); go(); });
  };

  const fromText = (text: string, fileName: string) => {
    const p = importPreview(text, ledger.txs, ledger.today);
    if (p.error) load(null, '', p.message, p.error === 'empty' ? 'Empty file' : 'Invalid CSV structure');
    else load(p.rows, fileName);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const fail = (error: string, errorTitle: string) => unlessDirty(() => load(null, '', error, errorTitle), REPLACE);
    if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) { fail('“' + file.name + '” isn’t a CSV file. Choose a .csv file, or download the example to see the format.', 'Unsupported file'); return; }
    if (file.size > MAX_CSV_BYTES) { fail('This file is larger than 1 MB. Split it into smaller files.', 'File too large'); return; }
    let text: string;
    try { text = await readText(file); } catch { fail('The file couldn’t be read. Try choosing it again.', 'Read failed'); return; }
    unlessDirty(() => fromText(text, file.name), REPLACE);
  };

  const edit = (i: number, patch: ImportPatch) => {
    if (!imp.rows) return;
    setDirty(true);
    if ((tab !== 'all' || q.trim()) && !pinned.has(i)) setPinned((p) => new Set(p).add(i));
    setImp({ ...imp, rows: revalidateImportRow(imp.rows, i, patch, ledger.txs, ledger.today) });
  };
  const select = (mode: 'eligible' | 'none' | 'eligibleIn') => {
    if (!imp.rows) return;
    setDirty(true);
    setImp({ ...imp, rows: selectImportRows(imp.rows, mode, new Set(vis)) });
  };

  const confirm = () => {
    if (!imp.rows || iv.nothing || busy.current) return;
    busy.current = true;
    // Saved against the newest ledger (also changes from another tab); rows that became duplicates meanwhile are skipped.
    const r = ledger.importRows(imp.rows, imp.fileName || 'CSV statement');
    busy.current = false;
    const name = imp.fileName || 'CSV';
    if (!r.added) {
      ui.notify(r.skipped ? 'Nothing was imported: the selected rows are already saved (added meanwhile, perhaps in another tab).' : 'Nothing was imported.');
      return;
    }
    setImp(IDLE); setDirty(false);
    ui.notify('Imported ' + r.added + ' transaction' + (r.added === 1 ? '' : 's') + ' from ' + name + '.' + (r.skipped ? ' ' + r.skipped + (r.skipped === 1 ? ' row was' : ' rows were') + ' skipped because the same record was saved meanwhile.' : ''), r.result);
    ui.go('/app/transactions');
  };

  // Leaving Capture (menu, back button, links) with an edited review asks first; closing the tab asks the browser.
  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) => dirtyRef.current && currentLocation.pathname !== nextLocation.pathname, []));
  const asking = useRef(false); // one question per blocked navigation (the effect re-runs when the dialog closes)
  useEffect(() => {
    if (blocker.state !== 'blocked') { asking.current = false; return; }
    if (asking.current) return;
    asking.current = true;
    ui.confirm(DISCARD, () => { setDirty(false); ui.closeModal(); blocker.proceed(); }, () => blocker.reset());
  }, [blocker, ui]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // The rows in view: status tab and search over the whole statement, then one page.
  const all = imp.rows || [];
  const vis: number[] = [];
  all.forEach((r, i) => { if (pinned.has(i) || ((tab === 'all' || importStatus(r) === tab) && importMatches(r, q))) vis.push(i); });
  const pages = Math.max(1, Math.ceil(vis.length / size));
  const cur = Math.min(page, pages);
  const shown = vis.slice((cur - 1) * size, cur * size);
  const narrowed = tab !== 'all' || q.trim() !== '';
  const eligibleInView = vis.filter((i) => importStatus(all[i]) === 'ready' && !all[i].include).length;
  const overrides = all.filter((r) => r.include && r.valid && (r.dup || r.sample)).length;
  const batches = ledger.derived.batches;

  return (
    <>
      <PageHeader title="Capture" sub="Import a fictional CSV statement instead of typing every entry." />
      <div className="ws">
        <div className="in">
          <div><h2 style={{ fontSize: '20px', fontWeight: 500, letterSpacing: '-.02em' }}>Statement file</h2><p className="mono mut" style={{ marginTop: '4px' }}>Read in this browser. Never uploaded.</p></div>
          <div className="drop">
            <b>Choose a CSV file</b>
            <span className="mut" style={{ fontSize: '14px' }}>Columns: date, type, category, amount, note. Dates as YYYY-MM-DD or DD/MM/YYYY.</span>
            <label className="btn" style={{ cursor: 'pointer' }}>Choose CSV file<input type="file" accept=".csv,text/csv" onChange={onFile} className="sr-only" /></label>
          </div>
          <button className="btn g" onClick={() => unlessDirty(() => fromText(exampleCsv(ledger.today), 'Sample statement (fictional)'), REPLACE)}>Load the sample statement</button>
          <a className="btn s" href={dataUri('text/csv', exampleCsv(ledger.today))} download="ruvia-example.csv">Download example CSV</a>
          <ol className="plist" style={{ marginTop: '6px' }}><li>Pick a file or the sample.</li><li>Fix or untick rows marked for attention.</li><li>Confirm. Totals and alerts update straight away.</li></ol>
          {batches.length > 0 && (
            <section className="imps" aria-labelledby="imps-h">
              <h3 id="imps-h" className="mono">IMPORTED STATEMENTS</h3>
              <ul>
                {batches.map((b) => {
                  const bv = batchView(b);
                  return (
                    <li key={b.id}>
                      <b>{bv.name}</b><span className="mono mut">{bv.meta}</span>
                      <span className="imp-acts">
                        <button className="btn s" onClick={() => ui.viewBatch(b.id)} aria-label={'View transactions from ' + b.name}>View transactions</button>
                        <button className="btn s" onClick={() => ui.askRemoveBatch(b.id)} aria-label={'Remove imported transactions from ' + b.name}>Remove</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mono mut" style={{ fontSize: '12px' }}>Records imported before this list existed are not shown here; they stay in Transactions.</p>
            </section>
          )}
          <p className="mono mut" style={{ marginTop: 'auto' }}>Receipt scanning isn't part of this build; no image reading is offered.</p>
        </div>
        <div className="out" ref={outRef}>
          {!imp.rows && !imp.error && <div className="empty" style={{ background: 'var(--bg)' }}><h3>No file loaded</h3><p>Choose a CSV or load the sample statement. Each row is checked before anything is saved.</p></div>}
          {imp.error && <div className="banner bad" role="alert"><b>{imp.errorTitle}</b><span>{imp.error}</span></div>}
          {imp.rows && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}><div><span className="tag t-brand">PREVIEW</span> <b>{imp.fileName}</b></div><button className="btn s" onClick={() => unlessDirty(() => load(null, ''))}>Clear</button></div>
              <div className="sumbar s5" aria-live="polite"><div><span className="mono mut">ROWS</span><b className="num">{iv.nRows}</b></div><div><span className="mono mut">SELECTED</span><b className="num ok-t">{iv.nOk}</b></div><div><span className="mono mut">NEED A FIX</span><b className="num bad-t">{iv.nBad}</b></div><div><span className="mono mut">DUPLICATES</span><b className="num dup-t">{iv.nDup}</b></div><div><span className="mono mut">SAMPLES</span><b className="num">{iv.count.sample}</b></div></div>
              <div className="rvw-tools">
                <div className="frow2" role="group" aria-label="Show rows">
                  {STATUS_TABS.map((t) => <button key={t.value} className="chip" aria-pressed={tab === t.value} onClick={() => view(t.value, q)}>{t.label} <span className="mono">{t.value === 'all' ? iv.nRows : iv.count[t.value]}</span></button>)}
                </div>
                <div className="rvw-row">
                  <input type="search" className="rvw-q" placeholder="Search notes, categories, dates or type" aria-label="Search this statement" value={q} onChange={(e) => view(tab, e.target.value)} />
                  <span className="rvw-sel">
                    <button className="btn s" onClick={() => select('eligible')} disabled={iv.nOk === iv.nEligible && all.every((r) => !r.include || importStatus(r) === 'ready')}>Select all eligible ({iv.nEligible})</button>
                    <button className="btn s" onClick={() => select('none')} disabled={!iv.nOk}>Deselect all</button>
                    {narrowed && <button className="btn s" onClick={() => select('eligibleIn')} disabled={!eligibleInView}>Select eligible in view ({eligibleInView})</button>}
                  </span>
                </div>
              </div>
              <p className="mono mut rvw-note">{narrowed ? 'Showing ' + vis.length + ' of ' + iv.nRows + ' rows. ' : ''}Statuses don’t overlap: a row that needs a fix counts there only, then duplicates, then samples. Rows that need a fix can’t be imported; duplicates and samples stay unticked unless you tick them.</p>
              {vis.length === 0 ? <div className="empty" style={{ background: 'var(--bg)' }}><h3>No rows here</h3><p>No row matches this view. Choose “All rows” or clear the search.</p></div> : (
                <div className="it-box" tabIndex={0} role="region" aria-label={'Statement rows ' + (shown.length ? all[shown[0]].line + ' to ' + all[shown[shown.length - 1]].line : '')}>
                  <table className="it">
                    <thead><tr><th scope="col" style={{ width: '6%' }}>Use</th><th scope="col" style={{ width: '16%' }}>Date</th><th scope="col" style={{ width: '14%' }}>Type</th><th scope="col" style={{ width: '22%' }}>Category</th><th scope="col" style={{ width: '12%' }}>Amount ₹</th><th scope="col" style={{ width: '15%' }}>Note</th><th scope="col" style={{ width: '15%' }}>Check</th></tr></thead>
                    <tbody>
                      {shown.map((i) => {
                        const r = iv.rows[i];
                        return (
                          <tr key={all[i].line}>
                            <td><input type="checkbox" checked={r.include} disabled={r.cantUse} onChange={(e) => edit(i, { include: e.target.checked })} aria-label={r.useAria} /></td>
                            <td><input type="text" value={r.date} onChange={(e) => edit(i, { date: e.target.value.trim() })} aria-label="Date" placeholder="YYYY-MM-DD" /></td>
                            <td><select value={r.type} onChange={(e) => edit(i, { type: e.target.value as ImportRow['form']['type'] })} aria-label="Type"><option value="">Choose…</option><option value="income">Money in</option><option value="expense">Money out</option></select></td>
                            <td>
                              {r.isIn && <select value={r.category} onChange={(e) => edit(i, { category: e.target.value })} aria-label="Category"><option value="">Choose…</option><option value="Pocket money">Pocket money</option><option value="Gifts">Gifts</option><option value="Rewards">Rewards</option><option value="Other income">Other income</option></select>}
                              {r.isOut && <select value={r.category} onChange={(e) => edit(i, { category: e.target.value })} aria-label="Category"><option value="">Choose…</option><option value="Food and snacks">Food and snacks</option><option value="Travel">Travel</option><option value="Books and education">Books and education</option><option value="Entertainment">Entertainment</option><option value="Shopping">Shopping</option><option value="Subscriptions">Subscriptions</option><option value="Other expenses">Other expenses</option></select>}
                              {r.noType && <span className="mono mut">Choose a type</span>}
                            </td>
                            <td><input type="text" inputMode="decimal" value={r.amount} onChange={(e) => edit(i, { amount: e.target.value })} aria-label="Amount" /></td>
                            <td><textarea rows={1} value={r.note} onChange={(e) => edit(i, { note: e.target.value })} aria-label="Note" title={r.note} /></td>
                            <td><span className={r.stCls}>{r.status}</span><div className="mono mut" style={{ fontSize: '11px' }}>{r.detail}</div></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {vis.length > 0 && (
                <nav className="pager" aria-label="Statement pages">
                  <span className="mono mut">{vis.length > size ? 'Rows ' + ((cur - 1) * size + 1) + '–' + ((cur - 1) * size + shown.length) + ' of ' + vis.length : vis.length + (vis.length === 1 ? ' row' : ' rows')}</span>
                  <label className="mono mut pg-size">Per page <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }} aria-label="Rows per page">{REVIEW_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
                  {pages > 1 && (
                    <span className="pg">
                      <button className="btn s g" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Previous</button>
                      <span className="mono" aria-live="polite">Page {cur} of {pages}</span>
                      <button className="btn s g" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next</button>
                    </span>
                  )}
                </nav>
              )}
              <section className="ibar" aria-label="Import">
                <div className="ib-txt">
                  <b data-testid="import-count">{iv.nOk} selected · {iv.nExcluded} excluded</b>
                  <span className="mono mut ib-money"><span>In {inr(iv.money.inP, { paise: true })}</span> · <span>Out {inr(iv.money.outP, { paise: true })}</span> · <span>Net {inr(iv.money.net, { sign: true, paise: true })}</span> · <span>Balance {inr(iv.money.before, { paise: true })} → {inr(iv.money.after, { paise: true })}</span></span>
                  {overrides > 0 && <span className="mono ib-warn">{overrides === 1 ? '1 ticked row is a possible duplicate or a sample. It will be saved as your own record.' : overrides + ' ticked rows are possible duplicates or samples. They will be saved as your own records.'}</span>}
                </div>
                <div className="ib-acts"><button className="btn g" onClick={() => unlessDirty(() => load(null, ''))}>Cancel</button><button className="btn" onClick={confirm} disabled={iv.nothing}>{iv.btn}<Icon className="arw" name="arrow" size={16} strokeWidth={2} square={false} /></button></div>
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
