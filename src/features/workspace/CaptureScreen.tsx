// Capture (/app/capture): V2.1 CAPTURE section. A CSV statement is read in this browser (never uploaded),
// every row is validated with the same rules as manual entry, duplicates are flagged, rows can be fixed or
// unticked, and only confirmed rows are added to the ledger. Notes are shown as plain text.
import { useState, type ChangeEvent } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { importPreview, type ImportRow } from '../../lib/import/csv';
import { PageHeader } from './PageHeader';
import { exampleCsv, importView, revalidateImportRow, type ImportPatch } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

interface ImportState { rows: ImportRow[] | null; fileName: string; error: string | null; errorTitle: string }
const IDLE: ImportState = { rows: null, fileName: '', error: null, errorTitle: '' };
const MAX_CSV_BYTES = 1024 * 1024;

const dataUri = (mime: string, s: string) => 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(s);

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('read'));
    r.readAsText(file);
  });
}

export function CaptureScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const [imp, setImp] = useState<ImportState>(IDLE);
  const iv = importView(imp.rows);

  const fromText = (text: string, fileName: string) => {
    const p = importPreview(text, ledger.txs, ledger.today);
    if (p.error) setImp({ rows: null, fileName: '', error: p.message, errorTitle: p.error === 'empty' ? 'Empty file' : 'Invalid CSV structure' });
    else setImp({ rows: p.rows, fileName, error: null, errorTitle: '' });
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) { setImp({ ...IDLE, error: '“' + file.name + '” isn’t a CSV file. Choose a .csv file, or download the example to see the format.', errorTitle: 'Unsupported file' }); return; }
    if (file.size > MAX_CSV_BYTES) { setImp({ ...IDLE, error: 'This file is larger than 1 MB. Split it into smaller files.', errorTitle: 'File too large' }); return; }
    let text: string;
    try { text = await readText(file); } catch { setImp({ ...IDLE, error: 'The file couldn’t be read. Try choosing it again.', errorTitle: 'Read failed' }); return; }
    fromText(text, file.name);
  };

  const edit = (i: number, patch: ImportPatch) => {
    if (!imp.rows) return;
    setImp({ ...imp, rows: revalidateImportRow(imp.rows, i, patch, ledger.txs, ledger.today) });
  };

  const confirm = () => {
    if (!imp.rows || iv.nothing) return;
    const r = ledger.importRows(imp.rows);
    if (!r.added) return;
    const name = imp.fileName || 'CSV';
    setImp(IDLE);
    ui.notify('Imported ' + r.added + ' transaction' + (r.added === 1 ? '' : 's') + ' from ' + name + '.', r.result);
    ui.go('/app/transactions');
  };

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
          <button className="btn g" onClick={() => fromText(exampleCsv(ledger.today), 'Sample statement (fictional)')}>Load the sample statement</button>
          <a className="btn s" href={dataUri('text/csv', exampleCsv(ledger.today))} download="ruvia-example.csv">Download example CSV</a>
          <ol className="plist" style={{ marginTop: '6px' }}><li>Pick a file or the sample.</li><li>Fix or untick rows marked for attention.</li><li>Confirm. Totals and alerts update straight away.</li></ol>
          <p className="mono mut" style={{ marginTop: 'auto' }}>Receipt scanning isn't part of this build; no image reading is offered.</p>
        </div>
        <div className="out" aria-live="polite">
          {!imp.rows && !imp.error && <div className="empty" style={{ background: 'var(--bg)' }}><h3>No file loaded</h3><p>Choose a CSV or load the sample statement. Each row is checked before anything is saved.</p></div>}
          {imp.error && <div className="banner bad" role="alert"><b>{imp.errorTitle}</b><span>{imp.error}</span></div>}
          {imp.rows && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}><div><span className="tag t-brand">PREVIEW</span> <b>{imp.fileName}</b></div><button className="btn s" onClick={() => setImp(IDLE)}>Clear</button></div>
              <div className="sumbar"><div><span className="mono mut">ROWS</span><b className="num">{iv.nRows}</b></div><div><span className="mono mut">SELECTED</span><b className="num ok-t">{iv.nOk}</b></div><div><span className="mono mut">NEED A FIX</span><b className="num bad-t">{iv.nBad}</b></div><div><span className="mono mut">DUPLICATES</span><b className="num dup-t">{iv.nDup}</b></div></div>
              <div className="scroll-x">
                <table className="it">
                  <thead><tr><th scope="col" style={{ width: '6%' }}>Use</th><th scope="col" style={{ width: '16%' }}>Date</th><th scope="col" style={{ width: '14%' }}>Type</th><th scope="col" style={{ width: '22%' }}>Category</th><th scope="col" style={{ width: '12%' }}>Amount ₹</th><th scope="col" style={{ width: '15%' }}>Note</th><th scope="col" style={{ width: '15%' }}>Check</th></tr></thead>
                  <tbody>
                    {iv.rows.map((r, i) => (
                      <tr key={imp.rows![i].line}>
                        <td><input type="checkbox" checked={r.include} disabled={r.cantUse} onChange={(e) => edit(i, { include: e.target.checked })} aria-label={r.useAria} /></td>
                        <td><input type="text" value={r.date} onChange={(e) => edit(i, { date: e.target.value.trim() })} aria-label="Date" placeholder="YYYY-MM-DD" /></td>
                        <td><select value={r.type} onChange={(e) => edit(i, { type: e.target.value as ImportRow['form']['type'] })} aria-label="Type"><option value="">Choose…</option><option value="income">Money in</option><option value="expense">Money out</option></select></td>
                        <td>
                          {r.isIn && <select value={r.category} onChange={(e) => edit(i, { category: e.target.value })} aria-label="Category"><option value="">Choose…</option><option value="Pocket money">Pocket money</option><option value="Gifts">Gifts</option><option value="Rewards">Rewards</option><option value="Other income">Other income</option></select>}
                          {r.isOut && <select value={r.category} onChange={(e) => edit(i, { category: e.target.value })} aria-label="Category"><option value="">Choose…</option><option value="Food and snacks">Food and snacks</option><option value="Travel">Travel</option><option value="Books and education">Books and education</option><option value="Entertainment">Entertainment</option><option value="Shopping">Shopping</option><option value="Subscriptions">Subscriptions</option><option value="Other expenses">Other expenses</option></select>}
                          {r.noType && <span className="mono mut">Choose a type</span>}
                        </td>
                        <td><input type="text" inputMode="decimal" value={r.amount} onChange={(e) => edit(i, { amount: e.target.value })} aria-label="Amount" /></td>
                        <td><input type="text" value={r.note} onChange={(e) => edit(i, { note: e.target.value })} aria-label="Note" /></td>
                        <td><span className={r.stCls}>{r.status}</span><div className="mono mut" style={{ fontSize: '11px' }}>{r.detail}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}><button className="btn g" onClick={() => setImp(IDLE)}>Cancel</button><button className="btn" onClick={confirm} disabled={iv.nothing}>{iv.btn}<Icon className="arw" name="arrow" size={16} strokeWidth={2} square={false} /></button></div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
