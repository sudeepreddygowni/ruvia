// The workspace dialogs and the detail drawer, translated from the DRAWER and DIALOGS sections of the
// approved workspace.template.html (same classes, text and structure).
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { SegmentedControl } from '../../components/ui/Form';
import { Dialog, Drawer } from '../../components/ui/Overlay';
import { useLedger } from '../../hooks/useLedger';
import { EXPENSE_CATS, INCOME_CATS } from '../../lib/finance/categories';
import { inr } from '../../lib/finance/money';
import type { GoalErrors, GoalFormState, TxFormState } from '../../lib/ledger/operations';
import { backupText } from '../../lib/storage/backup';
import type { TxErrors } from '../../lib/validation/transaction';
import { catIconName, clearHistoryText, impact, removeBatchText, txView, type ConfirmText } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

const without = <T extends object>(o: T, key: keyof T): T => { const n = { ...o }; delete n[key]; return n; };

/** F1 add / F3 edit. One form, one validation (RV.validateTx), real submit handler. */
export function TxDialog({ editingId, initial }: { editingId: string | null; initial: TxFormState }) {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const [form, setForm] = useState<TxFormState>(initial);
  const [errors, setErrors] = useState<TxErrors>({});
  const done = useRef(false); // blocks a second submit (double Enter / double click) after a successful save
  // RUVIA-005C: editing a fictional sample keeps it a sample unless the user explicitly chooses to keep it.
  const editingSample = !!editingId && ledger.txs.some((t) => t.id === editingId && t.source === 'sample');
  const [keepOwn, setKeepOwn] = useState(false);
  const set = (patch: Partial<TxFormState>, key: keyof TxErrors) => { setForm((f) => ({ ...f, ...patch })); setErrors((e) => without(e, key)); };
  const cats = form.type === 'income' ? INCOME_CATS : EXPENSE_CATS;
  const errKeys = Object.keys(errors);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (done.current) return;
    const r = editingId ? ledger.updateTx(editingId, form, { keepAsOwn: editingSample && keepOwn }) : ledger.addTx(form);
    if (!r.ok) {
      if (r.missing) { ui.closeModal(); ui.notify('That record no longer exists. It may have been deleted in another tab.'); return; }
      setErrors(r.errors);
      return;
    }
    done.current = true;
    const msg = editingId
      ? 'Changes saved. Totals, chart, goal and alerts updated.' + (editingSample ? (keepOwn ? ' It is now your own transaction.' : ' It is still a sample record.') : '')
      : (r.tx.type === 'income' ? 'Money in' : 'Money out') + ' of ' + inr(r.tx.amountPaise) + ' added.';
    ui.setNewId(r.tx.id);
    ui.closeModal();
    ui.notify(msg, r.result);
  };

  return (
    <Dialog title={editingId ? 'Edit transaction' : 'Add transaction'} onClose={ui.closeModal} onSubmit={onSubmit} initialFocus="#tx-amt"
      footer={<><Button variant="ghost" onClick={ui.closeModal}>Cancel</Button><Button type="submit" arrow>{editingId ? 'Save changes' : 'Save transaction'}</Button></>}>
      {errKeys.length > 1 && <div className="banner bad" role="alert"><span>{'Please fix ' + errKeys.length + ' fields below before saving.'}</span></div>}
      {editingSample && (
        <div className="banner">
          <b>Fictional sample record<span className="smp">SAMPLE</span></b>
          <span id="tx-own-help">{keepOwn ? 'It will become your own transaction and stay when you remove sample data.' : 'Your changes keep it a sample, so it is removed with the sample data. Choose “Keep as my own transaction” to keep it.'}</span>
          <div className="acts"><button type="button" className="chip" aria-pressed={keepOwn} aria-describedby="tx-own-help" onClick={() => setKeepOwn((k) => !k)}>Keep as my own transaction</button></div>
        </div>
      )}
      <fieldset className="tabs2" style={{ margin: 0, padding: 0 }}>
        <legend className="sr-only">Money in or money out</legend>
        {(['income', 'expense'] as const).map((t) => (
          <label key={t}>
            <input type="radio" name="tx-type" value={t} checked={form.type === t}
              onChange={() => set({ type: t, category: (t === 'income' ? INCOME_CATS : EXPENSE_CATS).indexOf(form.category) >= 0 ? form.category : '' }, 'type')} />
            <span><Icon name={t === 'income' ? 'in' : 'out'} size={16} strokeWidth={2} />{t === 'income' ? 'Money in' : 'Money out'}</span>
          </label>
        ))}
      </fieldset>
      <div className={'fld' + (errors.amount ? ' bad' : '')}>
        <label htmlFor="tx-amt">Amount</label>
        <div className="amtrow"><span aria-hidden="true">₹</span><input id="tx-amt" type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" value={form.amount}
          onChange={(e) => set({ amount: e.target.value }, 'amount')} aria-invalid={errors.amount ? 'true' : 'false'} aria-describedby={errors.amount ? 'tx-amt-err' : undefined} /></div>
        {errors.amount && <span className="err" id="tx-amt-err">{errors.amount}</span>}
      </div>
      <fieldset className={'fld' + (errors.category ? ' bad' : '')} style={{ margin: 0, padding: 0 }} aria-describedby={errors.category ? 'tx-cat-err' : undefined}>
        <legend className="fl" style={{ paddingTop: '8px' }}>Category</legend>
        <div className="cats">
          {cats.map((c) => (
            <label key={c}>
              <input type="radio" name="tx-cat" value={c} checked={form.category === c} onChange={() => set({ category: c }, 'category')} />
              <span><Icon name={catIconName(c)} size={14} strokeWidth={1.6} round />{c}</span>
            </label>
          ))}
        </div>
        {errors.category && <span className="err" id="tx-cat-err" style={{ padding: '0 14px 10px', display: 'block' }}>{errors.category}</span>}
      </fieldset>
      <div className="two">
        <div className={'fld' + (errors.date ? ' bad' : '')}>
          <label htmlFor="tx-date">Date</label>
          <input id="tx-date" type="date" max={ledger.today} value={form.date} onChange={(e) => set({ date: e.target.value }, 'date')}
            aria-invalid={errors.date ? 'true' : 'false'} aria-describedby={errors.date ? 'tx-date-err' : undefined} />
          {errors.date && <span className="err" id="tx-date-err">{errors.date}</span>}
        </div>
        <div className="fld">
          <label htmlFor="tx-note">Note (optional)</label>
          <input id="tx-note" type="text" maxLength={120} placeholder="e.g. Canteen lunch" value={form.note} onChange={(e) => set({ note: e.target.value }, 'note')} />
          {errors.note && <span className="err">{errors.note}</span>}
        </div>
      </div>
    </Dialog>
  );
}

/** F3 entry point: the record, with Edit and Delete. */
export function DetailDrawer({ id }: { id: string }) {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const t = ledger.txs.find((x) => x.id === id);
  if (!t) return null;
  const dt = txView(t);
  return (
    <Drawer title="Transaction" onClose={ui.closeModal}>
      <div><span className={dt.tagCls}>{dt.typeText}</span><div className="num" style={{ fontSize: '44px', fontWeight: 500, letterSpacing: '-.045em', marginTop: '10px' }}>{dt.amtText}</div></div>
      <dl className="dl"><dt>Description</dt><dd>{dt.title}{dt.sample && <span className="smp">SAMPLE</span>}</dd><dt>Category</dt><dd>{dt.category}</dd><dt>Date</dt><dd>{dt.dateText}</dd><dt>Source</dt><dd>{dt.sourceText}</dd></dl>
      {/* Edit and Delete stay within reach on small phones; a sample's explanation follows them (RUVIA-005C). */}
      <div style={{ display: 'flex', gap: '8px', marginTop: dt.sample ? undefined : 'auto' }}>
        <button className="btn" style={{ flex: 1 }} onClick={() => ui.openEdit(t)}>Edit</button>
        <button className="btn g" style={{ flex: 1 }} onClick={() => ui.askDelete(t)}>Delete</button>
      </div>
      {dt.sample && (
        <div className="banner">
          <span>Fictional sample: it is removed with the sample data unless you keep it.</span>
          <div className="acts"><button className="btn s" onClick={() => ui.keepAsOwn(t)}>Keep as my own transaction</button></div>
        </div>
      )}
    </Drawer>
  );
}

/**
 * RUVIA-005E: "Download a backup first" inside a confirmation before a large removal. The file is built when the
 * dialog opens, from the records as they are then; downloading changes nothing.
 */
function BackupFirst() {
  const ledger = useLedger();
  const href = useMemo(() => 'data:application/json;charset=utf-8,' + encodeURIComponent(backupText(ledger.txs, ledger.goal)), [ledger.txs, ledger.goal]);
  return (
    <p className="mut" style={{ marginTop: '12px', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
      <a className="btn s" href={href} download="ruvia-backup.json">Download a backup first</a><span className="mono" style={{ fontSize: '12px' }}>Optional. Restore it in Settings.</span>
    </p>
  );
}

export function ConfirmDialog({ text, go, cancel }: { text: ConfirmText; go: () => void; cancel?: () => void }) {
  const ui = useWorkspaceUI();
  const close = () => { cancel?.(); ui.closeModal(); };
  return (
    <Dialog title={text.title} onClose={close} noClose
      footer={<><Button variant="ghost" onClick={close}>{text.cancel || 'Cancel'}</Button><button className={'btn' + (text.danger ? ' bad' : '')} onClick={go}>{text.label}</button></>}>
      <p className="mut">{text.body}</p>
      {text.backup && <BackupFirst />}
    </Dialog>
  );
}

/**
 * RUVIA-005E: Clear transaction history. The records are fixed when the dialog opens (records added meanwhile, for
 * example in another tab, are kept). The goal choice defaults to keeping the user's goal; an unchanged sample goal
 * defaults to being removed with the history.
 */
export function ClearHistoryDialog() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const [snap] = useState(() => ({ ids: ledger.txs.map((t) => t.id), m: impact(ledger.txs), goal: ledger.goal }));
  const [goalChoice, setGoalChoice] = useState<'keep' | 'remove'>(ledger.derived.sampleGoal ? 'remove' : 'keep');
  const t = clearHistoryText(snap.ids.length, snap.m, snap.goal);
  const n = snap.ids.length;
  return (
    <Dialog title={t.title} onClose={ui.closeModal} noClose
      footer={<><Button variant="ghost" onClick={ui.closeModal}>Cancel</Button><button className="btn bad" disabled={!n && !(snap.goal && goalChoice === 'remove')} onClick={() => ui.clearHistory(snap.ids, !!snap.goal && goalChoice === 'remove')}>{n ? 'Clear ' + n + (n === 1 ? ' transaction' : ' transactions') : 'Remove goal'}</button></>}>
      <p className="mut">{t.body}</p>
      {snap.goal && (
        <div style={{ marginTop: '14px' }}>
          <p style={{ fontWeight: 500, marginBottom: '8px' }}>Savings goal “{snap.goal.name}”{ledger.derived.sampleGoal ? ' (sample)' : ''}</p>
          <SegmentedControl name="clear-goal" label="Savings goal" value={goalChoice} options={[{ value: 'keep', label: 'Keep my savings goal' }, { value: 'remove', label: 'Also remove my savings goal' }]} onChange={setGoalChoice} />
        </div>
      )}
      <p className="mut" style={{ marginTop: '12px' }}>This is not “Remove sample data” (samples only) or “Delete all data” (everything, no choice). You can undo straight after.</p>
      {n >= 10 && <BackupFirst />}
    </Dialog>
  );
}

/** RUVIA-005E: remove one CSV import's records, with the choice to keep the ones edited after importing. */
export function RemoveBatchDialog({ id }: { id: string }) {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const b = ledger.derived.batches.find((x) => x.id === id);
  const [keepEdited, setKeepEdited] = useState(false);
  if (!b) return <Dialog title="Remove imported transactions?" onClose={ui.closeModal} footer={<Button variant="ghost" onClick={ui.closeModal}>Close</Button>}><p className="mut">The records of this import are no longer here. Nothing to remove.</p></Dialog>;
  const keep = keepEdited ? b.editedIds : [];
  const removing = ledger.txs.filter((t) => t.batch && t.batch.id === id && !keep.includes(t.id));
  const t = removeBatchText({ ...b, present: removing.length }, impact(removing));
  return (
    <Dialog title={t.title} onClose={ui.closeModal} noClose
      footer={<><Button variant="ghost" onClick={ui.closeModal}>Cancel</Button><button className="btn bad" disabled={!removing.length} onClick={() => ui.removeBatch(id, keep)}>{'Remove ' + removing.length + (removing.length === 1 ? ' transaction' : ' transactions')}</button></>}>
      <p className="mut">{t.body}</p>
      {t.edited && (
        <div className="banner" style={{ marginTop: '12px' }}>
          <span>{t.edited}</span>
          <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}><input type="checkbox" className="ck" checked={keepEdited} onChange={(e) => setKeepEdited(e.target.checked)} />Keep the edited {b.edited === 1 ? 'record' : 'records'}</label>
        </div>
      )}
      <p className="mut" style={{ marginTop: '12px' }}>To keep other particular records, use “View transactions”, tick only the ones to remove and choose Delete selected. You can undo straight after.</p>
      {removing.length >= 10 && <BackupFirst />}
    </Dialog>
  );
}

/** Savings goal: name, positive target amount, target date (today or later for a new goal). */
export function GoalDialog({ editing, initial }: { editing: boolean; initial: GoalFormState }) {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const [gf, setGf] = useState<GoalFormState>(initial);
  const [errors, setErrors] = useState<GoalErrors>({});
  const done = useRef(false);
  const set = (patch: Partial<GoalFormState>, key: keyof GoalErrors) => { setGf((g) => ({ ...g, ...patch })); setErrors((e) => without(e, key)); };
  const sampleGoal = editing && ledger.derived.sampleGoal;
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (done.current) return;
    const r = ledger.saveGoal(gf, editing);
    if (!r.ok) { setErrors(r.errors); return; }
    done.current = true;
    ui.setSim({ daily: ui.sim.daily, cut: ui.sim.cut, days: null });
    ui.closeModal();
    const own = sampleGoal && r.goal && r.goal.source === 'user';
    ui.notify(editing ? 'Goal updated.' + (own ? ' It is now your own goal and stays when you remove sample data.' : sampleGoal ? ' Nothing changed, so it is still the sample goal.' : '') : 'Goal created.', r.result);
  };
  return (
    <Dialog title={editing ? 'Edit savings goal' : 'New savings goal'} onClose={ui.closeModal} onSubmit={onSubmit}
      footer={<><Button variant="ghost" onClick={ui.closeModal}>Cancel</Button><Button type="submit">Save goal</Button></>}>
      {sampleGoal && <div className="banner"><b>Sample goal<span className="smp">SAMPLE</span></b><span>If you change it, it becomes your own goal and is kept when you remove sample data. Saved unchanged, it stays a sample.</span></div>}
      <div className={'fld' + (errors.name ? ' bad' : '')}>
        <label htmlFor="g-name">What are you saving for?</label>
        <input id="g-name" type="text" maxLength={40} placeholder="e.g. Wireless headphones" value={gf.name} onChange={(e) => set({ name: e.target.value }, 'name')}
          aria-invalid={errors.name ? 'true' : 'false'} aria-describedby={errors.name ? 'g-name-err' : undefined} />
        {errors.name && <span className="err" id="g-name-err">{errors.name}</span>}
      </div>
      <div className="two">
        <div className={'fld' + (errors.target ? ' bad' : '')}>
          <label htmlFor="g-amt">Target amount (₹)</label>
          <input id="g-amt" type="text" inputMode="decimal" placeholder="5000" value={gf.target} onChange={(e) => set({ target: e.target.value }, 'target')}
            aria-invalid={errors.target ? 'true' : 'false'} aria-describedby={errors.target ? 'g-amt-err' : undefined} />
          {errors.target && <span className="err" id="g-amt-err">{errors.target}</span>}
        </div>
        <div className={'fld' + (errors.date ? ' bad' : '')}>
          <label htmlFor="g-date">Target date</label>
          <input id="g-date" type="date" min={ledger.today} value={gf.date} onChange={(e) => set({ date: e.target.value }, 'date')}
            aria-invalid={errors.date ? 'true' : 'false'} aria-describedby={errors.date ? 'g-date-err' : undefined} />
          {errors.date && <span className="err" id="g-date-err">{errors.date}</span>}
        </div>
      </div>
    </Dialog>
  );
}

export function HelpDialog() {
  const ui = useWorkspaceUI();
  return (
    <Dialog title="How RUVIA works" onClose={ui.closeModal}
      footer={<><Button variant="ghost" onClick={ui.loadSample}>Load sample data</Button><Button onClick={ui.closeModal}>Got it</Button></>}>
      <ol className="plist" style={{ gap: '10px' }}><li><b>Record your money.</b> Add transaction for anything you receive or spend.</li><li><b>Find anything.</b> Transactions has search, type, category and date filters.</li><li><b>Fix mistakes.</b> Open any record to edit or delete it. Every total updates straight away.</li><li><b>Set a goal.</b> Savings Studio shows progress, days left, the daily amount and a what-if simulator.</li><li><b>Explore safely.</b> Sample data is fictional and labelled SAMPLE. “Remove sample data” on Overview, Transactions or Settings takes it out and keeps everything of yours.</li><li><b>Understand it.</b> Smart alerts and Insights show each number and how it was worked out.</li></ol>
      <p className="mono mut">Everything stays in this browser. No account needed.</p>
    </Dialog>
  );
}
