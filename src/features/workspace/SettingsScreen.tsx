// Settings (/app/settings): V2.1 SETTINGS section. Appearance uses the shared ThemeProvider; the data tools
// (sample data, CSV export, JSON backup, restore, delete all) go through useLedger(). Delete all writes an
// empty ledger to ruvia.v1 only; the theme and anything else in browser storage stay.
import { useState, type ChangeEvent } from 'react';
import { FullLogo } from '../../components/brand/Brand';
import { SegmentedControl } from '../../components/ui/Form';
import { useLedger } from '../../hooks/useLedger';
import { useTheme } from '../../hooks/useTheme';
import { toCSVExport } from '../../lib/import/csv';
import { backupText, restoreProblemMessage, restoreProblems, validateBackup, type BackupValidation } from '../../lib/storage/backup';
import { today } from '../../lib/dates/dates';
import type { ThemePref } from '../../lib/storage/theme';
import { PageHeader } from './PageHeader';
import { restoreConfirm, sampleNotice } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' },
];
const dataUri = (mime: string, s: string) => 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(s);

/** Reads a chosen backup file and checks all of it before anything can be restored. */
async function readBackup(file: File): Promise<BackupValidation> {
  let text: string;
  try { text = await file.text(); } catch { return { error: 'the file couldn’t be read.' }; }
  let obj: unknown = null;
  try { obj = JSON.parse(text); } catch { /* handled below */ }
  if (!obj) return { error: 'This file isn’t valid JSON.' };
  const version = (obj as { version?: unknown }).version;
  if (version !== undefined && version !== 1) return { error: 'This backup was made by a different RUVIA version (' + String(version) + ').' };
  // RUVIA-005: a backup is restored whole or not at all; any record the app could not have created rejects it.
  const problems = restoreProblems(obj, today());
  if (problems.length) return { error: problems[0] === 'it is not a RUVIA backup file' ? 'This is not a RUVIA backup file.' : restoreProblemMessage(problems) };
  return validateBackup(obj);
}

export function SettingsScreen() {
  const { pref, setPref } = useTheme();
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const [restoreMsg, setRestoreMsg] = useState('Replaces all current records and your goal with a checked RUVIA backup. Nothing is merged.');
  const sp = ledger.derived.samples;
  const sn = sampleNotice(sp);
  const ownTxs = ledger.txs.filter((t) => t.source !== 'sample');
  const backup = backupText(ledger.txs, ledger.goal);

  const onRestore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const v = await readBackup(file);
    if (v.error !== undefined) { setRestoreMsg('Restore failed: ' + v.error + ' Nothing was changed.'); return; }
    ui.confirm(restoreConfirm(ledger.txs.length, v.txs.length, file.name, v.bad), () => {
      const r = ledger.restoreBackup(v.txs, v.goal);
      ui.closeModal();
      ui.notify('Backup restored: ' + v.txs.length + ' records.', r);
      setRestoreMsg('Last restore: ' + file.name);
    });
  };

  return (
    <>
      <PageHeader title="Settings" sub="Appearance, sample data and your saved records." />
      <div className="set">
        <section className="card" aria-labelledby="s1">
          <div className="ch"><h2 id="s1">Appearance</h2></div>
          <SegmentedControl name="theme" label="Theme" value={pref} options={THEME_OPTIONS} onChange={setPref} />
          <p className="mono mut" style={{ marginTop: '10px' }}>Saved in this browser and shared with the RUVIA landing page.</p>
        </section>
        <section className="card" aria-labelledby="s2">
          <div className="ch"><h2 id="s2">Sample data</h2></div>
          <div className="sr"><div><b>Load sample data</b><p>13 fictional transactions labelled SAMPLE, dated relative to today, plus a sample goal if you have no goal. Nothing of yours is changed.</p></div><button className="btn g" onClick={ui.loadSample} disabled={sp.samples > 0}>Load sample data</button></div>
          <div className="sr"><div><b>Remove sample data</b><p>{sn ? sn.text + ' Removing takes out only the samples; your own records and goal stay.' : 'No sample data loaded. Your records are all your own.'}</p></div><button className="btn s" onClick={ui.askRemoveSamples} disabled={!sp.any}>Remove sample data</button></div>
        </section>
        <section className="card" aria-labelledby="s3">
          <div className="ch"><h2 id="s3">Your data</h2></div>
          <div className="sr"><div><b>Export as CSV</b><p>{sp.samples
            ? 'Open it in any spreadsheet app. “Export my records” leaves out the ' + sp.samples + ' fictional samples. The full export marks them in a source column, and importing it back leaves them unticked.'
            : 'Open it in any spreadsheet app.'}</p></div>
            <div className="acts" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <a className="btn s" href={dataUri('text/csv', toCSVExport(ownTxs))} download="ruvia-transactions.csv">{sp.samples ? 'Export my records' : 'Export CSV'}</a>
              {sp.samples > 0 && <a className="btn s" href={dataUri('text/csv', toCSVExport(ledger.txs, { withSource: true }))} download="ruvia-transactions-with-samples.csv">Export all, incl. samples</a>}
            </div></div>
          <div className="sr"><div><b>Download a backup</b><p>All records and your goal in one file{sp.any ? ', with sample data still marked as sample' : ''}.</p></div><a className="btn s" href={dataUri('application/json', backup)} download="ruvia-backup.json">Download</a></div>
          <div className="sr"><div><b>Restore a backup</b><p aria-live="polite">{restoreMsg}</p></div><label className="btn s" style={{ cursor: 'pointer' }}>Choose file<input type="file" accept=".json,application/json" onChange={onRestore} className="sr-only" /></label></div>
          <div className="sr"><div><b>Clear transaction history</b><p>Removes every transaction{sp.samples ? ', yours and samples,' : ''} so you can start fresh. You choose whether your savings goal stays. Your theme is kept.</p></div><button className="btn s" onClick={ui.askClearHistory} disabled={!ledger.txs.length}>Clear history</button></div>
          <div className="sr"><div><b>Delete all data</b><p>Removes every transaction, yours and samples, and your goal from this browser. This is not the same as removing sample data.</p></div><button className="btn bad" onClick={ui.askDeleteAll}>Delete all</button></div>
        </section>
        <section className="card" aria-labelledby="s4">
          <div className="ch"><h2 id="s4">Privacy</h2></div>
          <ul className="plist"><li>Records are stored only in this browser on this device.</li><li>No account, password or personal details are needed.</li><li>RUVIA doesn't connect to banks, UPI or payment apps.</li><li>Clearing browser data may remove saved records. Download a backup first.</li><li>Private windows may not keep data after they close.</li><li>Browser storage isn't encrypted and isn't a permanent backup.</li></ul>
        </section>
        <section className="card" aria-labelledby="s5" style={{ gridColumn: '1 / -1' }}>
          <div className="ch"><h2 id="s5">About</h2><span className="mono mut">IAIB Screening Edition · v0.2.0</span></div>
          <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div className="plate"><FullLogo width={103} height={96} /></div>
            <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <p style={{ maxWidth: '70ch' }}>RUVIA (Rupee + Via) is a student-first pocket money and savings tracker built for the MoneyWise problem statement at the Ignite AI Buildathon 2026. It records what you enter and explains it. It isn't a bank, doesn't move money and doesn't give financial advice.</p>
              <p className="mono mut" style={{ maxWidth: '80ch' }}>Built with: GSAP 3.15.1 · Hanken Grotesk and JetBrains Mono (Google Fonts, SIL Open Font License 1.1) · interface patterns adapted from the participant's Client Feedback Reconciler · code generated with Claude (Anthropic) under the participant's direction.</p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
