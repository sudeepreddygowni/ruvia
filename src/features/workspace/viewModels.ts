// Workspace view models: the presentation values V2.1 built inside workspace-logic.js renderVals(),
// split into small pure functions (no React, no storage). Same text, same classes, same rounding, with two
// documented corrections (see "Corrections" below). tests/unit/workspace-view-models.test.ts compares these
// with the original renderVals() and also checks independent expected values.
//
// Corrections against V2.1:
//   1. Percentages are computed as part × 100 ÷ whole instead of part ÷ whole × 100. The original order can
//      land a hair below a whole number (e.g. 1,450 ÷ 5,000 × 100 = 28.999…), so the floored goal progress
//      showed 28% instead of 29% and round-half cases could round down. Integer × 100 first is exact.
//   2. Import duplicate flags are re-checked for every row after any edit (V2.1 only re-checked the edited
//      row, so a row could stay marked "Repeated in this file" after the row it repeated was changed).
import type { IconName } from '../../components/ui/icons';
import { addDays, fmtDate } from '../../lib/dates/dates';
import { CAT_ICON, EXPENSE_CATS, INCOME_CATS } from '../../lib/finance/categories';
import type { GoalState, Summary, Weekly } from '../../lib/finance/ledger';
import { inr } from '../../lib/finance/money';
import { dupKey, dupText, type ImportRow } from '../../lib/import/csv';
import type { BatchInfo, RestoreResult, SamplePlan } from '../../lib/ledger/operations';
import { validateTx } from '../../lib/validation/transaction';
import type { Goal, Transaction } from '../../types/ledger';

/** part × 100 ÷ whole, exact for integer paise; 0 when there is nothing to divide by (never NaN/Infinity). */
export function pctOf(part: number, whole: number): number {
  return whole ? part * 100 / whole : 0;
}

const plural = (n: number, one: string, many: string) => n + (n === 1 ? one : many);

export function catIconName(category: string): IconName {
  return (CAT_ICON[category] || 'dot') as IconName;
}

/** Bézier sampler for the Savings Studio path (same curve as the SVG): progress % → point on the path. */
export const GPATH = (() => {
  const segs = [[[20, 130], [160, 130], [200, 30], [330, 60]], [[330, 60], [460, 90], [520, 20], [580, 20]]];
  const pts: number[][] = [], len = [0];
  segs.forEach((s, si) => {
    for (let i = si ? 1 : 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t;
      pts.push([u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0],
        u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1]]);
    }
  });
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  return (pct: number): number[] => {
    const target = Math.max(0, Math.min(100, pct)) / 100 * total;
    for (let i = 1; i < len.length; i++) if (len[i] >= target) {
      const f = (target - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    }
    return pts[pts.length - 1];
  };
})();

// ---------- transactions ----------

export interface TxView {
  id: string; title: string; category: string; dateText: string; sample: boolean; icon: IconName; iconCls: string;
  tagCls: string; amtText: string; amtCls: string; typeText: string; typeIcon: IconName; rowCls: string; trCls: string;
  aria: string; editAria: string; delAria: string; sourceText: string;
}

const SOURCE_TEXT: Record<string, string> = { manual: 'Added by hand', csv: 'Imported from CSV', sample: 'Fictional sample data', ocr: 'Receipt capture' };

/** V2.1 vm(t): one record as shown in lists, the table and the detail drawer. */
export function txView(t: Transaction, newId: string | null = null): TxView {
  const inc = t.type === 'income';
  const title = t.note || t.category;
  return {
    id: t.id, title, category: t.category, dateText: fmtDate(t.date), sample: t.source === 'sample',
    icon: catIconName(t.category), iconCls: 'ci' + (inc ? ' in' : ''), tagCls: 'tag ' + (inc ? 't-ok' : 't-brand'),
    amtText: inr(inc ? t.amountPaise : -t.amountPaise, { sign: true, paise: true }),
    amtCls: inc ? 'amt-in num' : 'amt-out num', typeText: inc ? 'Money in' : 'Money out', typeIcon: inc ? 'in' : 'out',
    rowCls: 'row' + (newId === t.id ? ' rv-new' : ''), trCls: newId === t.id ? 'rv-new' : '',
    aria: title + ', ' + (inc ? 'money in ' : 'money out ') + inr(t.amountPaise, { paise: true }) + ', ' + fmtDate(t.date),
    editAria: 'Edit ' + title, delAria: 'Delete ' + title,
    sourceText: SOURCE_TEXT[t.source || ''] || 'Added by hand',
  };
}

export interface ConfirmText {
  title: string; body: string; label: string; danger: boolean;
  /** RUVIA-005E: label of the button that keeps everything as it is (default "Cancel"). */
  cancel?: string;
  /** RUVIA-005E: offer "Download a backup first" in the dialog (large removals). */
  backup?: boolean;
}

export function deleteConfirm(t: Transaction): ConfirmText {
  return { title: 'Delete this transaction?', body: (t.note || t.category) + ' · ' + inr(t.amountPaise, { paise: true }) + ' on ' + fmtDate(t.date) + '. Your balance, chart, goal and alerts will be recalculated. You can undo straight after.', label: 'Delete', danger: true };
}
export const REMOVE_GOAL_CONFIRM: ConfirmText = { title: 'Remove this savings goal?', body: 'Your transactions stay exactly as they are. Only the goal is removed.', label: 'Remove goal', danger: true };
export function addSamplesConfirm(n: number): ConfirmText {
  return { title: 'Add sample records to your own?', body: 'You have ' + plural(n, ' saved record', ' saved records') + '. 13 fictional sample records will be added alongside ' + (n === 1 ? 'it' : 'them') + ' and clearly labelled SAMPLE, so your totals will include both until you remove the samples. Nothing of yours is changed, and “Remove sample data” takes the samples out again in one step.', label: 'Add sample records', danger: false };
}

// ---------- sample data (RUVIA-005C) ----------

const txWord = (n: number) => plural(n, ' transaction', ' transactions');

/** The sentence about the goal in the removal confirmation and the result message. */
function goalFate(p: SamplePlan, done: boolean): string {
  if (p.goalRemoved) return ' The unchanged sample goal “' + p.goalRemoved.name + '” ' + (done ? 'was' : 'will be') + ' removed too.';
  if (p.goalKept && p.goalKeptLegacy) return ' Your goal “' + p.goalKept.name + '” ' + (done ? 'was' : 'will be') + ' kept: it was set before RUVIA labelled sample goals, so it is treated as yours. Remove it in Savings Studio if you don’t want it.';
  if (p.goalKept) return ' Your savings goal “' + p.goalKept.name + '” ' + (done ? 'is' : 'will be') + ' kept.';
  return '';
}

/** Confirmation for "Remove sample data", worked out from the ledger as it is when the dialog opens. */
export function removeSamplesConfirm(p: SamplePlan): ConfirmText {
  const what = p.samples ? txWord(p.samples) : 'no sample transactions';
  const own = p.own ? ' Your ' + plural(p.own, ' own transaction', ' own transactions') + (p.own === 1 ? ' stays' : ' stay') + ' exactly as ' + (p.own === 1 ? 'it is' : 'they are') + '.' : ' You have no transactions of your own yet.';
  return {
    title: 'Remove sample data?',
    body: (p.samples ? what.replace(/^(\d+) /, '$1 fictional sample ') + ' will be removed.' : 'There are no sample transactions left.') + own + goalFate(p, false) + (p.samples ? ' Edited samples go too, unless you kept them as your own.' : ''),
    label: 'Remove sample data', danger: true,
  };
}

/** Result message, from what the removal actually did (it can differ from the dialog if another tab changed data). */
export function samplesRemovedMessage(p: SamplePlan): string {
  if (!p.any) return 'There was no sample data left to remove. Nothing was changed.';
  const head = p.samples ? plural(p.samples, ' sample transaction', ' sample transactions') + ' removed.' : 'No sample transactions were left.';
  const own = p.own ? ' Your ' + plural(p.own, ' own transaction is', ' own transactions are') + ' unchanged.' : '';
  return head + own + goalFate(p, true);
}

/** The compact notice near the totals while sample data is active. Null when there is none. */
export function sampleNotice(p: SamplePlan) {
  if (!p.any) return null;
  const mixed = p.samples > 0 && p.own > 0;
  const title = 'Sample data is active.';
  let text: string;
  if (!p.samples) text = 'Your goal “' + (p.goalRemoved ? p.goalRemoved.name : '') + '” is the fictional sample goal.';
  else if (mixed) text = 'Your totals include ' + plural(p.samples, ' fictional sample record', ' fictional sample records') + ' and ' + plural(p.own, ' record', ' records') + ' of your own.';
  else text = 'Your totals include ' + plural(p.samples, ' fictional example record', ' fictional example records') + ', labelled SAMPLE.';
  return { title, text, mixed, aria: title + ' ' + text };
}
export function deleteAllConfirm(n: number): ConfirmText {
  return { title: 'Delete all data?', body: 'This permanently removes all ' + n + ' records and your goal from this browser. It can’t be undone. Download a backup first if you might want them later.', label: 'Delete everything', danger: true };
}
export const START_FRESH_CONFIRM: ConfirmText = { title: 'Start fresh?', body: 'The unreadable saved data will be replaced with an empty ledger. Download it first if you want to keep a copy.', label: 'Start fresh', danger: true };
export function restoreConfirm(current: number, incoming: number, fileName: string, bad: number): ConfirmText {
  return { title: 'Restore this backup?', body: 'Your current ' + current + ' records will be replaced by ' + incoming + ' records from “' + fileName + '”' + (bad ? ' (' + bad + ' invalid records will be skipped)' : '') + '.', label: 'Replace and restore', danger: true };
}

// ---------- bulk management (RUVIA-005E) ----------

/** Counts and money of a set of records, in integer paise. */
export interface Impact { n: number; nIn: number; nOut: number; inP: number; outP: number; net: number; samples: number; imported: number }
export function impact(txs: Transaction[]): Impact {
  const o: Impact = { n: txs.length, nIn: 0, nOut: 0, inP: 0, outP: 0, net: 0, samples: 0, imported: 0 };
  for (const t of txs) {
    if (t.type === 'income') { o.nIn++; o.inP += t.amountPaise; } else { o.nOut++; o.outP += t.amountPaise; }
    if (t.source === 'sample') o.samples++;
    if (t.batch) o.imported++;
  }
  o.net = o.inP - o.outP;
  return o;
}

/** "₹1,000.00 money in · ₹200.00 money out · net +₹800.00" */
export function impactText(m: Impact): string {
  return inr(m.inP, { paise: true }) + ' money in · ' + inr(m.outP, { paise: true }) + ' money out · net ' + inr(m.net, { sign: true, paise: true });
}

/** How a balance moves when records with this net are removed. */
function balanceEffect(net: number): string {
  if (!net) return 'Your balance stays the same.';
  return 'Your balance goes ' + (net > 0 ? 'down' : 'up') + ' by ' + inr(Math.abs(net), { paise: true }) + '.';
}

const txs1 = (n: number) => plural(n, ' transaction', ' transactions');

/** RUVIA-005E: the confirmation for "Delete selected". Removes only these records, by id. */
export function bulkDeleteConfirm(sel: Transaction[]): ConfirmText {
  const m = impact(sel);
  const parts = [
    plural(m.nIn, ' money-in record', ' money-in records') + ' (' + inr(m.inP, { paise: true }) + ') and ' + plural(m.nOut, ' money-out record', ' money-out records') + ' (' + inr(m.outP, { paise: true }) + ').',
    balanceEffect(m.net),
    m.samples ? (m.samples === m.n ? 'All of them are fictional sample records.' : plural(m.samples, ' of them is a fictional sample record.', ' of them are fictional sample records.')) : 'None of them are sample records.',
    'Only the selected records are removed; every other record stays exactly as it is. Your savings goal and appearance settings are kept. You can undo straight after.',
  ];
  return { title: 'Delete ' + plural(m.n, ' selected transaction?', ' selected transactions?'), body: parts.join(' '), label: 'Delete ' + txs1(m.n), danger: true, backup: m.n >= 10 };
}

/** Result of a bulk deletion, honest about records that were already gone (e.g. deleted in another tab). */
export function bulkDeletedMessage(removed: number, asked: number): string {
  if (!removed) return 'Nothing was deleted: the selected records no longer exist.';
  return txs1(removed) + ' deleted.' + (removed < asked ? ' ' + plural(asked - removed, ' selected record was', ' selected records were') + ' already gone.' : '') + ' Every total was recalculated.';
}

/** Result of an Undo of a bulk removal. */
export function restoredMessage(r: Pick<RestoreResult, 'restored' | 'present' | 'skippedSamples' | 'goalRestored' | 'refused'> & { stale?: boolean }): string {
  if (r.stale || r.refused) return 'Not restored: your records were replaced or cleared after this (backup restore, Clear history or Delete all). Nothing was changed.';
  const bits: string[] = [];
  bits.push(r.restored ? txs1(r.restored) + ' restored' + (r.goalRestored ? ', with your savings goal.' : '.') : r.goalRestored ? 'Savings goal restored.' : 'Nothing to restore.');
  if (r.present) bits.push(plural(r.present, ' record was', ' records were') + ' already back.');
  if (r.skippedSamples) bits.push(plural(r.skippedSamples, ' sample record was', ' sample records were') + ' not restored because sample data was removed since.');
  return bits.join(' ');
}

/** RUVIA-005E: "Clear transaction history" (keeps theme; goal by choice). */
export function clearHistoryText(n: number, m: Impact, goal: Goal | null): { title: string; body: string } {
  return {
    title: 'Clear transaction history?',
    body: 'All ' + txs1(n) + ' will be removed (your own and imported records' + (m.samples ? ', and ' + m.samples + ' fictional sample' + (m.samples === 1 ? ' record' : ' records') : '') + '). ' +
      (n ? 'Your balance becomes ₹0.00 (it is ' + inr(m.net, { paise: true }) + ' now). ' : '') +
      'Your appearance settings are kept.' + (goal ? '' : ' You have no savings goal.'),
  };
}
export function clearedMessage(removed: number, goalRemoved: boolean, kept: number, goal: Goal | null): string {
  return 'Transaction history cleared: ' + txs1(removed) + ' removed.' + (goalRemoved ? ' Your savings goal was removed too.' : goal ? ' Your savings goal “' + goal.name + '” is kept.' : '') +
    (kept ? ' ' + plural(kept, ' record added meanwhile was', ' records added meanwhile were') + ' kept.' : '') + ' Your theme is unchanged.';
}

/** RUVIA-005E: one import in the Imported statements list. */
export function batchView(b: BatchInfo) {
  const when = new Date(b.at);
  const date = isNaN(when.getTime()) ? '' : when.getFullYear() + '-' + String(when.getMonth() + 1).padStart(2, '0') + '-' + String(when.getDate()).padStart(2, '0');
  return {
    name: b.name, meta: 'Imported ' + fmtDate(date) + ' · ' + (b.present === b.imported ? txs1(b.present) : b.present + ' of ' + b.imported + ' records still here') + (b.edited ? ' · ' + b.edited + ' edited' : ''),
  };
}
export function removeBatchText(b: BatchInfo, m: Impact) {
  return {
    title: 'Remove imported transactions?',
    body: txs1(b.present) + ' from “' + b.name + '” will be removed (' + impactText(m) + '). ' + balanceEffect(m.net) +
      ' Records you added by hand, other imports, sample records, your savings goal and your theme are kept.',
    edited: b.edited ? (b.edited === 1 ? '1 of these records was edited after importing. It still belongs to this import and is removed too, unless you keep it.' : b.edited + ' of these records were edited after importing. They still belong to this import and are removed too, unless you keep them.') : '',
  };
}
export function batchRemovedMessage(removed: number, name: string): string {
  return removed ? txs1(removed) + ' from “' + name + '” removed. Everything else is unchanged.' : 'Nothing was removed: the records of “' + name + '” are no longer here.';
}

// ---------- overview summary ----------

export function overviewView(txs: Transaction[], sum: Summary, gs: GoalState, goal: Goal | null) {
  const nIn = txs.filter((t) => t.type === 'income').length, nOut = txs.length - nIn;
  const pct = goal && gs.state !== 'none' ? Math.min(100, pctOf(gs.saved, goal.targetPaise)) : 0;
  return {
    balText: inr(sum.balance), incText: inr(sum.income), expText: inr(sum.expense), balNeg: sum.balance < 0,
    balCls: 'num' + (sum.balance < 0 ? ' neg' : ''),
    incCount: nIn + ' money-in entr' + (nIn === 1 ? 'y' : 'ies'), expCount: nOut + ' money-out entr' + (nOut === 1 ? 'y' : 'ies'),
    balDash: pct.toFixed(1) + ' 100',
  };
}

/** Counter formats from V2.1 paintCounters(). */
export const COUNTER_FORMAT = {
  bal: (v: number) => inr(v),
  inc: (v: number) => inr(v, { sign: true }),
  exp: (v: number) => (v ? '−' + inr(v) : inr(0)),
};

// ---------- spending by category ----------

export interface CatView { name: string; color: string; amtText: string; pctText: string; pctBar: string; cls: string; aria: string }
export interface SegView { name: string; color: string; dash: string; off: string; w: number; op: number }

export function categoryView(sum: Summary, hot: string | null) {
  const R = 70, C = 2 * Math.PI * R;
  let acc = 0;
  const share = (paise: number) => pctOf(paise, sum.expense);
  const cats: CatView[] = sum.cats.map((c) => ({
    name: c.name, color: c.color, amtText: inr(c.paise), pctText: Math.round(share(c.paise)) + '%', pctBar: share(c.paise).toFixed(1),
    cls: hot === c.name ? 'hot' : '', aria: c.name + ' ' + inr(c.paise) + ' ' + Math.round(share(c.paise)) + '% of spending. Show transactions.', // RUVIA-003: visible text first (WCAG 2.5.3)
  }));
  const segs: SegView[] = sum.cats.map((c) => {
    const len = share(c.paise) / 100 * C, gap = sum.cats.length > 1 ? 2.5 : 0, l = Math.max(0.01, len - gap);
    const s = { name: c.name, color: c.color, dash: l.toFixed(2) + ' ' + (C - l).toFixed(2), off: (-acc).toFixed(2), w: hot === c.name ? 24 : 18, op: hot && hot !== c.name ? 0.3 : 1 };
    acc += len;
    return s;
  });
  const hc = sum.cats.find((c) => c.name === hot);
  const center = hc
    ? { label: hc.name, amt: inr(hc.paise), sub: Math.round(share(hc.paise)) + '% of spending' }
    : { label: 'Total spent', amt: inr(sum.expense), sub: sum.cats.length + ' categor' + (sum.cats.length === 1 ? 'y' : 'ies') };
  const chartSummary = 'Spending by category: ' + sum.cats.map((c) => c.name + ' ' + inr(c.paise) + ' (' + Math.round(share(c.paise)) + '%)').join(', ');
  // RUVIA-005C: each share is rounded on its own, so the shown percentages can add up to 99% or 101%.
  const shownTotal = sum.cats.reduce((a, c) => a + Math.round(share(c.paise)), 0);
  const roundNote = sum.cats.length > 1 && shownTotal !== 100 ? 'Shares are rounded to whole percentages, so they add up to ' + shownTotal + '% here. The rupee amounts are exact.' : '';
  return { cats, segs, center, chartSummary, roundNote };
}

// ---------- goal ----------

export interface GoalNode { x: string; ty: string; rx: string; ry: string; s: number; fill: string; stroke: string; label: string }
export interface GoalView {
  name: string; targetText: string; dateText: string; pctText: string; pctRound: number; pctBar: string; pctRawNote: string;
  savedText: string; remainingText: string; daysText: string; dailyText: string; dailyShort: string; ariaText: string;
  ticks: { at: number; cls: string }[]; dash: string; nodes: GoalNode[]; mx: string; my: string; showMarker: boolean;
  stateMsgShow: boolean; stateCls?: string; stateTitle?: string; stateMsg?: string;
}

/** V2.1 goal view (G): Overview card and Savings Studio. Returns null when there is no goal. */
export function goalView(goal: Goal | null, gs: GoalState, balance: number): GoalView | null {
  if (!goal || gs.state === 'none') return null;
  const pctRaw = pctOf(gs.saved, goal.targetPaise), pct = Math.min(100, pctRaw), pctRound = Math.floor(pctRaw);
  const daysText = gs.days < 0 ? 'Ended ' + (-gs.days) + (gs.days === -1 ? ' day ago' : ' days ago') : gs.days === 0 ? 'Due today' : plural(gs.days, ' day', ' days');
  const G: GoalView = {
    name: goal.name, targetText: inr(goal.targetPaise), dateText: fmtDate(goal.targetDate),
    pctText: pctRound + '%', pctRound: Math.min(100, pctRound), pctBar: pct.toFixed(1),
    pctRawNote: pctRaw > 100 ? 'Your balance is ' + Math.round(pctRaw) + '% of the target' : 'of ' + inr(goal.targetPaise),
    savedText: inr(gs.saved), remainingText: inr(gs.remaining), daysText,
    dailyText: gs.state === 'active' ? '₹' + gs.dailyRupees.toLocaleString('en-IN') + ' / day' : gs.state === 'today' ? inr(gs.remaining) + ' today' : gs.state === 'achieved' ? 'Nothing more needed' : '—',
    dailyShort: gs.state === 'active' ? '₹' + gs.dailyRupees + '/day' : 'amount',
    ariaText: goal.name + ': ' + pctRound + '% saved, ' + inr(gs.remaining) + ' remaining, ' + daysText,
    ticks: [25, 50, 75, 100].map((p) => ({ at: p, cls: 'track-tick' + (p === 100 ? ' end' : '') + (pct >= p ? ' lit' : '') })),
    dash: pct.toFixed(2) + ' 100',
    nodes: [0, 25, 50, 75, 100].map((p) => {
      const xy = GPATH(p), lit = pct >= p && (p > 0 || pct > 0), s = p === 100 ? 16 : 12;
      return { x: xy[0].toFixed(1), ty: (xy[1] + 30).toFixed(1), rx: (xy[0] - s / 2).toFixed(1), ry: (xy[1] - s / 2).toFixed(1), s,
        fill: lit ? (p === 100 ? '#FF952E' : 'var(--brand-fill)') : 'var(--bg)', stroke: p === 100 ? '#FF952E' : (lit ? 'var(--brand-fill)' : 'var(--dim)'), label: p === 0 ? 'START' : p + '%' };
    }),
    mx: '', my: '', showMarker: pct > 0 && pct < 100,
    stateMsgShow: gs.state !== 'active' || gs.negative,
  };
  const mk = GPATH(pct);
  G.mx = mk[0].toFixed(1); G.my = mk[1].toFixed(1);
  if (gs.state === 'achieved') { G.stateCls = 'banner ok'; G.stateTitle = 'Goal reached'; G.stateMsg = 'Your available balance covers ' + goal.name + '. Progress stops at 100%; your full balance of ' + inr(gs.saved) + ' is still shown.'; }
  else if (gs.state === 'expired') { G.stateCls = 'banner amb'; G.stateTitle = 'The target date has passed'; G.stateMsg = 'You reached ' + pctRound + '% by ' + fmtDate(goal.targetDate) + '. Edit the goal to choose a new date, or remove it.'; }
  else if (gs.state === 'today') { G.stateCls = 'banner amb'; G.stateTitle = 'Due today'; G.stateMsg = inr(gs.remaining) + ' is still needed today to reach the target.'; }
  else if (gs.negative) { G.stateCls = 'banner bad'; G.stateTitle = 'Balance below zero'; G.stateMsg = 'Progress counts from ₹0 while your balance is negative (' + inr(balance) + ').'; }
  return G;
}

// ---------- smart alerts (F6) ----------

export interface AlertView { tagCls: string; kind: string; text: string; basis: string }

/** Week-on-week change as part × 100 ÷ whole; null when the previous 7 days had no spending. */
export function weekChange(wk: Weekly): number | null {
  return wk.prev > 0 ? pctOf(wk.cur - wk.prev, wk.prev) : null;
}

/** V2.1 alerts: data-driven only. Always a spending-share alert and a goal/date alert; extra ones when relevant. */
export function alertsView(sum: Summary, gs: GoalState, goal: Goal | null, wk: Weekly): AlertView[] {
  const alerts: AlertView[] = [];
  if (sum.cats.length) {
    const top = sum.cats[0];
    alerts.push({ tagCls: 'tag t-brand', kind: 'SPENDING SHARE', text: top.name + ' represent' + (top.name.slice(-1) === 's' ? '' : 's') + ' ' + Math.round(pctOf(top.paise, sum.expense)) + '% of your recorded spending.', basis: inr(top.paise) + ' of ' + inr(sum.expense) });
  } else alerts.push({ tagCls: 'tag t-brand', kind: 'SPENDING SHARE', text: 'No spending recorded yet, so there are no category shares to compare.', basis: 'Add an expense to see this' });
  if (!goal || gs.state === 'none') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'Set a savings goal with a date to see how much to save each day.', basis: 'Based on your goal and today’s date' });
  else if (gs.state === 'active') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'With ' + plural(gs.days, ' day', ' days') + ' remaining, reaching your goal requires another ₹' + gs.dailyRupees.toLocaleString('en-IN') + ' per day.', basis: inr(gs.remaining) + ' ÷ ' + gs.days + ' days, rounded up' });
  else if (gs.state === 'today') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'Your goal is due today and needs ' + inr(gs.remaining) + ' more.', basis: 'Target date ' + fmtDate(goal.targetDate) });
  else if (gs.state === 'expired') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'Your goal date passed ' + (-gs.days) + ' day' + (gs.days === -1 ? '' : 's') + ' ago, ' + inr(gs.remaining) + ' short.', basis: 'Edit the goal to set a new date' });
  else alerts.push({ tagCls: 'tag t-ok', kind: 'GOAL REACHED', text: 'You’ve reached your goal ' + (gs.days > 0 ? plural(gs.days, ' day', ' days') + ' early.' : 'on time.'), basis: inr(gs.saved) + ' ≥ ' + inr(goal.targetPaise) });
  const ch = weekChange(wk);
  if (wk.prev > 0 && wk.cur > 0 && ch !== null) alerts.push({ tagCls: 'tag t-brand', kind: 'THIS WEEK', text: 'You spent ' + inr(wk.cur) + ' in the last 7 days, ' + Math.abs(Math.round(ch)) + '% ' + (ch >= 0 ? 'more' : 'less') + ' than the 7 days before.', basis: fmtDate(wk.curStart, false) + '–' + fmtDate(wk.curEnd, false) + ' vs ' + fmtDate(wk.prevStart, false) + '–' + fmtDate(wk.prevEnd, false) });
  if (sum.balance < 0) alerts.unshift({ tagCls: 'tag t-bad', kind: 'BALANCE', text: 'Your recorded spending is ' + inr(-sum.balance) + ' more than your recorded income.', basis: inr(sum.income) + ' − ' + inr(sum.expense) });
  return alerts;
}

// ---------- insights ----------

/** V2.1 INS: the four insight cards with their working shown. */
export function insightsView(sum: Summary, gs: GoalState, goal: Goal | null, wk: Weekly) {
  const topC = sum.cats[0];
  const topPct = topC ? pctOf(topC.paise, sum.expense) : 0;
  const ch = weekChange(wk);
  const g = goal && gs.state !== 'none' ? gs : null;
  return {
    shareLead: topC ? topC.name + ' account' + (topC.name.slice(-1) === 's' ? '' : 's') + ' for ' + Math.round(topPct) + '% of your recorded expenses.' : 'No expenses recorded yet. Once you add some, this shows where your money goes.',
    shareCalc: topC ? inr(topC.paise, { paise: true }) + ' ÷ ' + inr(sum.expense, { paise: true }) + ' × 100 = ' + topPct.toFixed(1) + '%' : '',
    topName: topC ? topC.name.toLowerCase() : '', topCategory: topC ? topC.name : null,
    goalLead: !goal || !g ? 'No savings goal yet. Set one to see what’s left to save.' : g.remaining === 0 ? 'Your available balance already covers ' + goal.name + '.' : 'Your savings goal needs another ' + inr(g.remaining) + '.',
    goalCalc: goal && g ? inr(goal.targetPaise) + ' target − ' + inr(g.saved) + ' available = ' + inr(g.remaining) + (sum.balance < 0 ? ' (balance below zero counts as ₹0)' : '') : '',
    dailyCalcShow: !!g && g.state === 'active',
    dailyLead: !goal || !g ? 'Set a goal with a target date to see a daily amount.' : g.state === 'active' ? 'Saving ₹' + g.dailyRupees.toLocaleString('en-IN') + ' per day for the next ' + plural(g.days, ' day', ' days') + ' would reach your target, assuming no additional spending.' : g.state === 'today' ? 'The target date is today: ' + inr(g.remaining) + ' is still needed.' : g.state === 'expired' ? 'The target date has passed, so there is no daily amount. Choose a new date in Savings Studio.' : 'Goal reached. No daily saving needed.',
    dailyCalc: g && g.state === 'active' ? inr(g.remaining, { paise: true }) + ' ÷ ' + g.days + ' days = ' + inr(g.dailyPaise, { paise: true }) + ' → ₹' + g.dailyRupees + ' per day' : '',
    curRange: fmtDate(wk.curStart, false) + '–' + fmtDate(wk.curEnd, false), prevRange: fmtDate(wk.prevStart, false) + '–' + fmtDate(wk.prevEnd, false),
    curText: inr(wk.cur), prevText: inr(wk.prev),
    weekLead: wk.prev === 0 && wk.cur === 0 ? 'No spending recorded in either of the last two weeks.' : wk.prev === 0 || ch === null ? 'You spent ' + inr(wk.cur) + ' this week. There’s no spending recorded the week before, so there’s no percentage to compare.' : 'You spent ' + inr(wk.cur) + ' this week, ' + Math.abs(Math.round(ch)) + '% ' + (ch >= 0 ? 'more' : 'less') + ' than the week before.',
    weekCalc: wk.prev > 0 && ch !== null ? '(' + inr(wk.cur) + ' − ' + inr(wk.prev) + ') ÷ ' + inr(wk.prev) + ' × 100 = ' + ch.toFixed(1) + '%' : 'Previous period total is ₹0, so a percentage change is not calculated.',
  };
}

// ---------- Savings Studio simulator ----------

export interface SimState { daily: number; cut: number; days: number | null }
export const SIM_DEFAULT: SimState = { daily: 80, cut: 0, days: null };

/**
 * V2.1 "What if?" projection. Hypothetical only: it reads the balance and goal, never changes them.
 * Saving ₹daily and spending ₹cut less are two separate daily habits, so they add once per day.
 */
export function simView(sim: SimState, goal: Goal | null, gs: GoalState) {
  if (!goal || gs.state === 'none') return null;
  const simDays = sim.days != null ? sim.days : (gs.days > 0 ? Math.min(120, gs.days) : 30);
  const perDay = (sim.daily + sim.cut) * 100, proj = gs.saved + perDay * simDays, tgt = goal.targetPaise, scale = Math.max(tgt, proj) * 1.05;
  const gap = proj - tgt;
  return {
    daily: sim.daily, cut: sim.cut, days: simDays, dailyText: '₹' + sim.daily, cutText: '₹' + sim.cut, daysText: plural(simDays, ' day', ' days'),
    projText: inr(proj), curW: (gs.saved / scale * 100).toFixed(1), addW: (perDay * simDays / scale * 100).toFixed(1), tgtX: (tgt / scale * 100).toFixed(1),
    gapLabel: gap >= 0 ? 'Projected surplus' : 'Projected shortfall', gapText: inr(Math.abs(gap)), gapCls: 'num ' + (gap >= 0 ? 'st-ok' : 'st-dup'),
    reachText: gs.remaining === 0 ? 'Already reached' : perDay > 0 ? Math.ceil(gs.remaining / perDay) + ' days' : 'Never, at ₹0 a day',
  };
}

/** "Use required ₹X/day" button: the slider values that match the real daily requirement. */
export function simFromRequirement(gs: GoalState): SimState | null {
  if (gs.state !== 'active') return null;
  return { daily: Math.min(500, gs.dailyRupees), cut: 0, days: Math.min(120, gs.days) };
}

// ---------- filters (F4) ----------

/** source (RUVIA-005C): 'own' hides fictional samples, 'sample' shows only them. Like every filter, it changes the list only. */
export interface Filters { q: string; type: 'all' | 'income' | 'expense'; category: string; range: 'all' | 'today' | '7d' | 'month' | 'custom'; from: string; to: string; source: 'all' | 'own' | 'sample'; /** RUVIA-005E: one import's batch id; absent or '' = all. */ batch?: string }
export const NO_FILTERS: Filters = { q: '', type: 'all', category: 'all', range: 'all', from: '', to: '', source: 'all' };
export function categoryFilter(name: string): Filters {
  return { q: '', type: 'expense', category: name, range: 'all', from: '', to: '', source: 'all' };
}

export interface ChipView { label: string; aria: string; clear: Partial<Filters> }

export function filterView(F: Filters, shown: number, total: number, batchName = '') {
  const active = !!(F.q || F.type !== 'all' || F.category !== 'all' || F.range !== 'all' || F.source !== 'all' || F.batch);
  const chips: ChipView[] = [];
  if (F.q) chips.push({ label: '“' + F.q + '”', aria: 'Remove search', clear: { q: '' } });
  if (F.type !== 'all') chips.push({ label: F.type === 'income' ? 'Money in' : 'Money out', aria: 'Remove type filter', clear: { type: 'all' } });
  if (F.category !== 'all') chips.push({ label: F.category, aria: 'Remove category filter', clear: { category: 'all' } });
  if (F.source !== 'all') chips.push({ label: F.source === 'own' ? 'Your records only' : 'Samples only', aria: 'Remove records filter', clear: { source: 'all' } });
  if (F.batch) chips.push({ label: 'Import: ' + (batchName || 'removed import'), aria: 'Remove import filter', clear: { batch: '' } });
  if (F.range !== 'all') chips.push({ label: { today: 'Today', '7d': 'Last 7 days', month: 'This month', custom: 'Custom: ' + (F.from ? fmtDate(F.from, false) : 'start') + ' – ' + (F.to ? fmtDate(F.to, false) : 'today') }[F.range], aria: 'Remove date filter', clear: { range: 'all', from: '', to: '' } });
  const FV = {
    custom: F.range === 'custom', chips, active,
    types: ([['all', 'All'], ['income', 'Money in'], ['expense', 'Money out']] as const).map((x) => ({ value: x[0], label: x[1], pressed: F.type === x[0] ? 'true' : 'false' })),
    none: total > 0 && shown === 0, some: shown > 0,
    countText: active ? 'Showing ' + shown + ' of ' + total + ' records' : plural(total, ' record', ' records') + ', newest first',
    noneTitle: F.q && chips.length === 1 ? 'Nothing matches “' + F.q + '”' : 'No records match these filters',
    noneMsg: F.q && chips.length === 1 ? 'Try a different word, such as a category name or part of a note.' : 'Try widening the date range or removing a filter.',
  };
  if (F.range === 'custom' && F.from && F.to && F.from > F.to) { FV.noneTitle = 'The start date is after the end date'; FV.noneMsg = 'Swap the From and To dates.'; }
  return FV;
}

// ---------- CSV import preview ----------

/**
 * RUVIA-005E: every row has exactly one review status, in this order of precedence, so the four counts always add
 * up to the number of rows: 'bad' (needs a fix) → 'dup' (possible duplicate) → 'sample' (labelled sample in the
 * file) → 'ready'. A row that is both a duplicate and a sample counts once, as a duplicate.
 */
export type ImportStatus = 'ready' | 'bad' | 'dup' | 'sample';
export function importStatus(r: ImportRow): ImportStatus {
  return !r.valid ? 'bad' : r.dup ? 'dup' : r.sample ? 'sample' : 'ready';
}
/** Rows a bulk "Select all" may tick: valid, not a duplicate, not a sample. Others only by a tick of their own. */
export function eligibleRow(r: ImportRow): boolean {
  return importStatus(r) === 'ready';
}

/** RUVIA-005E: search in the review by note, category, date (as typed or normalised) or type words. */
export function importMatches(r: ImportRow, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const type = r.form.type === 'income' ? 'income money in' : r.form.type === 'expense' ? 'expense money out' : '';
  return (r.form.note + ' ' + r.form.category + ' ' + r.form.date + ' ' + type + ' ' + r.raw).toLowerCase().indexOf(s) >= 0;
}

/** RUVIA-005E: bulk selection in the review. Never ticks a row that needs a fix, a duplicate or a sample. */
export function selectImportRows(rows: ImportRow[], mode: 'eligible' | 'none' | 'eligibleIn', within?: Set<number>): ImportRow[] {
  return rows.map((r, i) => {
    const want = mode === 'none' ? false : mode === 'eligible' ? eligibleRow(r) : within && within.has(i) ? (eligibleRow(r) || (r.include && r.valid)) : r.include;
    return want === r.include ? r : { ...r, include: want };
  });
}

export function importView(rows: ImportRow[] | null, balancePaise = 0) {
  const irows = rows || [];
  const nOk = irows.filter((r) => r.include && r.valid).length, nBad = irows.filter((r) => !r.valid).length, nDup = irows.filter((r) => r.dup).length;
  const count: Record<ImportStatus, number> = { ready: 0, bad: 0, dup: 0, sample: 0 };
  let inP = 0, outP = 0, nEligible = 0;
  for (const r of irows) {
    count[importStatus(r)]++;
    if (eligibleRow(r)) nEligible++;
    if (r.include && r.valid && r.paise !== undefined) { if (r.form.type === 'income') inP += r.paise; else outP += r.paise; }
  }
  const net = inP - outP;
  return {
    count, nEligible, nExcluded: irows.length - nOk,
    money: { inP, outP, net, before: balancePaise, after: balancePaise + net },
    nRows: irows.length, nOk, nBad, nDup,
    summary: irows.length + ' rows read · ' + nOk + ' selected · ' + nBad + ' need attention · ' + nDup + ' possible duplicates',
    nothing: nOk === 0, btn: nOk ? 'Import ' + plural(nOk, ' transaction', ' transactions') : 'Nothing selected to import',
    rows: irows.map((r) => {
      const errs = Object.values(r.errors) as string[];
      return {
        include: !!r.include, cantUse: !r.valid, date: r.form.date, type: r.form.type, category: r.form.category, amount: r.form.amount, note: r.form.note,
        isIn: r.form.type === 'income', isOut: r.form.type === 'expense', noType: !r.form.type,
        status: !r.valid ? 'Needs a fix' : r.dup ? 'Possible duplicate' : r.sample ? 'Sample record' : 'Ready', stCls: !r.valid ? 'bad-t' : r.dup || r.sample ? 'dup-t' : 'ok-t',
        detail: !r.valid ? 'Line ' + r.line + ': ' + errs[0] : r.dup ? r.dup + '. Tick to import anyway.' : r.sample ? 'Line ' + r.line + ': marked as a fictional sample in this export. Tick to import it as your own.' : 'Line ' + r.line,
        useAria: 'Import line ' + r.line,
      };
    }),
  };
}

export type ImportPatch = Partial<Pick<ImportRow['form'], 'date' | 'type' | 'category' | 'amount' | 'note'>> & { include?: boolean };

/**
 * V2.1 revalidateRow(): an edited row is validated with the same rules as manual entry. Then every row's
 * duplicate flag is recomputed (against saved records and earlier valid rows), so flags never go stale.
 * Rows whose flag did not change keep the user's tick; a row that becomes a duplicate is unticked.
 */
export function revalidateImportRow(rows: ImportRow[], i: number, patch: ImportPatch, existing: Transaction[], today: string): ImportRow[] {
  const out = rows.slice();
  const r = { ...out[i] };
  const { include, ...fields } = patch;
  const form = { ...r.form, ...fields };
  if (fields.type !== undefined && (form.type === 'income' ? INCOME_CATS : EXPENSE_CATS).indexOf(form.category) < 0) form.category = '';
  const v = validateTx(form, today);
  r.form = form; r.errors = v.errors; r.valid = v.ok; r.paise = v.paise;
  out[i] = r;
  const saved = new Map<string, string>();
  existing.forEach((t) => { const k = dupKey(t); if (saved.get(k) !== 'saved') saved.set(k, t.source === 'sample' ? 'sample' : 'saved'); });
  const seen = new Set<string>();
  for (let j = 0; j < out.length; j++) {
    const row = j === i ? r : { ...out[j] };
    const before = row.dup;
    row.dup = '';
    if (row.valid) {
      const k = dupKey({ date: row.form.date, type: row.form.type, amountPaise: row.paise, note: row.form.note });
      if (saved.has(k)) row.dup = dupText(saved.get(k) as string);
      else if (seen.has(k)) row.dup = dupText('file');
      else seen.add(k);
    }
    if (j === i) row.include = row.valid && (include !== undefined ? !!include : !row.dup && !row.sample);
    else if (row.dup !== before || !row.valid) row.include = row.valid && !row.dup && !row.sample;
    out[j] = row;
  }
  return out;
}

/** V2.1 exampleCsv(): a fictional statement with deliberate problems (duplicate, negative, missing category). */
export function exampleCsv(today: string): string {
  const d = (n: number) => addDays(today, -n);
  return 'date,type,category,amount,note\n' + [
    [d(6), 'income', 'Pocket money', '500', 'Weekly pocket money'], [d(5), 'expense', 'Food and snacks', '60', 'Vada pav and chai'],
    [d(4), 'expense', 'Books and education', '145', 'Geometry box'], [d(3), 'expense', 'Travel', '40', 'Shared auto'],
    [d(3), 'expense', 'Travel', '40', 'Shared auto'], [d(2), 'expense', 'Subscriptions', '-99', 'Music app'],
    [d(1), 'expense', '', '80', 'Stationery'], [d(0), 'income', 'Rewards', '100', 'Quiz prize'],
  ].map((r) => r.join(',')).join('\n');
}
