// Storage warnings shown above every workspace screen. "Unavailable" and "corrupt" are the V2.1 banners;
// "failed" (a refused write, e.g. storage full) and "skipped" (invalid saved records left out) are RUVIA-002
// additions so the user always knows when the screen differs from what is saved.
import { useLedger } from '../../hooks/useLedger';
import { useWorkspaceUI } from './workspaceUi';

const dataUri = (mime: string, s: string) => 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(s);

export function StorageBanners() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const backup = () => dataUri('application/json', JSON.stringify({ app: 'RUVIA', version: 1, exportedAt: new Date().toISOString(), transactions: ledger.txs, goal: ledger.goal }, null, 2));
  return (
    <>
      {ledger.status === 'unavailable' && <div className="banner amb" role="status"><b>Browser storage is unavailable</b><span>RUVIA can't save in this browser (private mode or blocked storage). Changes work for this visit only.</span></div>}
      {ledger.status === 'failed' && (
        <div className="banner amb" role="status"><b>Your latest changes aren't saved</b><span>This browser refused to store RUVIA's records (its storage may be full). What you see lasts for this visit only. Download a backup to keep it; RUVIA tries to save again with your next change.</span>
          <div className="acts"><a className="btn s" href={backup()} download="ruvia-backup.json">Download a backup</a></div></div>
      )}
      {ledger.status === 'corrupt' && (
        <div className="banner bad" role="alert"><b>Saved data couldn't be read</b><span>The records saved in this browser are damaged or not in RUVIA’s format, so they weren’t loaded. Nothing has been deleted yet.</span>
          <div className="acts"><a className="btn s" href={dataUri('text/plain', ledger.corruptRaw || '')} download="ruvia-unreadable-data.txt">Download the unreadable data</a><button className="btn bad" onClick={ui.askStartFresh}>Start fresh</button></div></div>
      )}
      {ledger.skipped > 0 && ledger.skippedRaw && (
        <div className="banner amb" role="status"><b>{ledger.skipped === 1 ? '1 saved record couldn’t be read' : ledger.skipped + ' saved records couldn’t be read'}</b><span>They aren’t in RUVIA’s format, so they’re left out of your totals and won’t be kept when RUVIA next saves. Download the original saved data if you want a copy.</span>
          <div className="acts"><a className="btn s" href={dataUri('text/plain', ledger.skippedRaw)} download="ruvia-original-data.txt">Download the original data</a></div></div>
      )}
    </>
  );
}
