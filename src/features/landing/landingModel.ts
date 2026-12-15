// Landing-page data and arithmetic, moved unchanged out of V2.1 landing-logic.js renderVals().
// Kept separate from the ledger engine on purpose: the landing demo is fictional, works in whole rupees,
// and never reads or writes the user's saved records.
import type { LightfallOptions } from '../../components/backgrounds/lightfall/lightfall-engine';

/** Whole-rupee formatter used only by the landing page (V2.1 landing `inr`). */
export function inrR(r: number): string {
  const s = String(Math.round(Math.abs(r)));
  let l = s.slice(-3);
  const rest = s.slice(0, -3);
  if (rest) l = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + l;
  return (r < 0 ? '−' : '') + '₹' + l;
}

// Lightfall settings, from the art direction brief, checked against real WebGL2 renders (V2.1, unchanged).
export const LF_DARK: LightfallOptions = { colors: ['#FFFFFF', '#B49AF8'], backgroundColor: '#5825D1', speed: 0.24, streakCount: 2, streakWidth: 0.65, streakLength: 1.25, density: 0.55, glow: 0.8, twinkle: 0.12, backgroundGlow: 0.07, headGlow: 0.55, depth: 0.65, bloom: 0.25, zoom: 3, opacity: 0.85, mouseInteraction: true, mouseStrength: 0.25, mouseRadius: 0.4, mouseDampening: 0.2, lens: 0.35, holdToWarp: false, intro: true, fade: 0.15, lightMode: false };
export const LF_LIGHT: LightfallOptions = { colors: ['#5825D1'], backgroundColor: '#FFFFFF', speed: 0.22, streakCount: 2, streakWidth: 0.65, streakLength: 1.25, density: 0.5, glow: 0.55, twinkle: 0.1, backgroundGlow: 0, headGlow: 0.3, depth: 0.65, bloom: 0.1, zoom: 3, opacity: 0.55, mouseInteraction: true, mouseStrength: 0.2, mouseRadius: 0.4, mouseDampening: 0.2, lens: 0.3, holdToWarp: false, intro: true, fade: 0.2, lightMode: true };

/** V2.1 lfOptions(): theme settings plus a device-pixel-ratio cap (1 on narrow screens, 1.5 otherwise). */
export function lfOptions(dark: boolean, viewportWidth: number): LightfallOptions {
  const o = Object.assign({}, dark ? LF_DARK : LF_LIGHT);
  o.dpr = viewportWidth < 760 ? 1 : 1.5;
  return o;
}

// ---------- C: problem manifesto ----------
export const MF = 'Pocket money arrives. A snack here, a bus fare there, a game top-up at night. By the end of the week, the money is gone and nobody can say where.';
export const PB_WEEK = [[60, 0, 40], [80, 0, 40], [40, 150, 0], [90, 0, 40], [60, 0, 80], [120, 200, 60], [70, 0, 0]];
export const PB_COL = ['#5825D1', '#FF952E', '#2C8C99'];

export function weekModel(shownDays: number) {
  let total = 0, food = 0;
  const days = PB_WEEK.map((d, i) => {
    const on = i < shownDays;
    if (on) { d.forEach((v) => { total += v; }); food += d[0]; }
    return { cls: 'day' + (on ? '' : ' off'), parts: d.map((v, j) => ({ h: Math.round(v * 0.36), c: PB_COL[j] })).filter((p) => p.h > 0) };
  });
  return {
    days,
    totalText: inrR(total),
    caption: shownDays >= 7 ? 'One week. Food alone: ' + inrR(food) + '.' : 'Spent so far this week',
    aria: 'Fictional spending over ' + shownDays + ' of 7 days, total ' + inrR(total),
  };
}

/** Scroll progress of the manifesto (0–1) and the opacity of word i of n, as in V2.1 onScroll(). */
export function manifestoProgress(top: number, height: number, vh: number): number {
  return Math.min(1, Math.max(0, (vh * 0.85 - top) / (vh * 0.55 + height)));
}
// RUVIA-004 (proposed, for owner approval): dimmed words start at 0.46 instead of V2.1's 0.16, so even an unlit
// word has at least 3:1 contrast in both themes (WCAG 1.4.3 large text: the manifesto is 32 px or more, weight 500).
// Light: 3.13:1, dark: 4.37:1 (measured in Chrome). The reveal itself is unchanged: same curve, same timing, ending at full opacity.
export const MF_DIM = 0.46;
export function wordOpacity(p: number, i: number, n: number): string {
  const t = (p * 1.15 * n - i) / 4;
  return (MF_DIM + (1 - MF_DIM) * Math.min(1, Math.max(0, t))).toFixed(2);
}
/** How many days of the week chart are filled in for the chart's position on screen. */
export function weekDaysShown(top: number, vh: number): number {
  const q = Math.min(1, Math.max(0, (vh * 0.95 - top) / (vh * 0.5)));
  return Math.min(7, Math.ceil(q * 7));
}

// ---------- D: how it works (interactive demo) ----------
export interface DemoEntry { label: string; amt: number; cat: string }

export const CAT_COL: Record<string, string> = { 'Food and snacks': '#5825D1', 'Entertainment': '#FF952E', 'Travel': '#2C8C99' };
export const SEED: DemoEntry[] = [{ label: 'Game top-up', amt: -150, cat: 'Entertainment' }, { label: 'Bus fare', amt: -60, cat: 'Travel' }, { label: 'Snacks after class', amt: -100, cat: 'Food and snacks' }, { label: 'Pocket money', amt: 500, cat: 'Income' }];
export const STEPS = [['01', 'Record.', 'Add what comes in and what goes out. Amount, category, done.', 'RECORD'], ['02', 'Understand.', 'See which categories take the biggest share, with the maths shown.', 'UNDERSTAND'], ['03', 'Save.', 'Set a target and a date. RUVIA works out the amount for each day.', 'SAVE']] as const;
export const DEMO_ACTIONS: [string, number, string][] = [['Pocket money', 500, 'Income'], ['Snacks after class', -100, 'Food and snacks'], ['Bus fare', -60, 'Travel'], ['Game top-up', -150, 'Entertainment']];
/** The demo window lists the latest 6 entries; every entry still counts in the totals. */
export const DEMO_VISIBLE = 6;
export const DEMO_GOAL = 1000;
export const DEMO_DAYS = 20;

const signed = (amt: number) => (amt > 0 ? '+' : '−') + inrR(Math.abs(amt)).replace('−', '');

export function demoModel(demo: DemoEntry[]) {
  let inc = 0, out = 0;
  const cats: Record<string, number> = {};
  demo.forEach((d) => { if (d.amt > 0) inc += d.amt; else { out -= d.amt; cats[d.cat] = (cats[d.cat] || 0) - d.amt; } });
  const bal = inc - out;
  const pct = Math.max(0, Math.min(100, Math.floor(Math.max(0, bal) / DEMO_GOAL * 100)));
  const rem = Math.max(0, DEMO_GOAL - Math.max(0, bal));
  const catList = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
  const top = catList[0];
  const hidden = demo.length - DEMO_VISIBLE;
  return {
    acts: DEMO_ACTIONS.map((a) => ({ label: a[0], amount: a[1], cat: a[2], amt: signed(a[1]), color: a[1] > 0 ? 'var(--inc)' : 'var(--ink)' })),
    rows: demo.slice(0, DEMO_VISIBLE).map((d) => ({ label: d.label, amt: signed(d.amt), color: d.amt > 0 ? 'var(--inc)' : 'var(--ink)' })),
    empty: !demo.length, more: demo.length > DEMO_VISIBLE,
    moreText: hidden + ' earlier entr' + (hidden === 1 ? 'y' : 'ies') + ' not listed, still counted',
    countText: 'FICTIONAL · NOT SAVED',
    balText: inrR(bal), inText: inrR(inc), outText: inrR(out), pct, pctText: pct + '%', endCls: rem === 0 ? 'on' : '',
    noSpend: out === 0, hasSpend: out > 0,
    cats: catList.map((c) => ({ name: c, pct: (cats[c] / out * 100).toFixed(1), pctText: Math.round(cats[c] / out * 100) + '%', color: CAT_COL[c] || '#9A93A8' })),
    shareCalc: top ? top + ': ' + inrR(cats[top]) + ' ÷ ' + inrR(out) + ' × 100 = ' + Math.round(cats[top] / out * 100) + '%' : '',
    insight: rem === 0 ? 'Goal reached. Progress stops at 100%.' : '(' + inrR(DEMO_GOAL) + ' − ' + inrR(Math.max(0, bal)) + ') ÷ ' + DEMO_DAYS + ' days = ' + inrR(Math.ceil(rem / DEMO_DAYS)) + ' a day, rounded up',
    // raw values, for tests
    totals: { inc, out, bal, rem },
  };
}

export function demoChanged(demo: DemoEntry[]): boolean {
  return demo !== SEED && JSON.stringify(demo) !== JSON.stringify(SEED);
}

// ---------- E: savings preview ----------
export interface SavingsInput { cur: number; tgt: number; days: number }
export const SAVINGS_START: SavingsInput = { cur: 2450, tgt: 5000, days: 25 };

export function savingsModel(sv: SavingsInput) {
  const remain = Math.max(0, sv.tgt - sv.cur), daily = Math.ceil(remain / sv.days);
  return {
    cur: sv.cur, tgt: sv.tgt, days: sv.days,
    curText: inrR(sv.cur), tgtText: inrR(sv.tgt), daysText: sv.days + (sv.days === 1 ? ' day' : ' days'),
    dailyText: remain === 0 ? 'Done' : inrR(daily), pct: Math.min(100, sv.cur / sv.tgt * 100).toFixed(1), endCls: remain === 0 ? 'on' : '',
    formula: remain === 0 ? 'Saved ≥ target. Nothing more needed.' : '(' + inrR(sv.tgt) + ' − ' + inrR(sv.cur) + ') ÷ ' + sv.days + ' days = ' + inrR(daily) + ', rounded up',
  };
}
