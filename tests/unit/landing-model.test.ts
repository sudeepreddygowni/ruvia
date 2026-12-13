// Landing demo, savings sliders and week chart: values must match the approved V2.1 landing logic.
// The original landing-logic.js class is run here with a stub DCLogic (like the V2.1 journey harness) and its
// renderVals() output is compared with the React app's model functions.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { DEMO_ACTIONS, SAVINGS_START, SEED, demoChanged, demoModel, lfOptions, savingsModel, weekModel, type DemoEntry } from '../../src/features/landing/landingModel.ts';

const src = readFileSync(new URL('../../reference/approved-v2.1/ruvia-v2-source/src/landing-logic.js', import.meta.url), 'utf8');
class DCLogic { state: Record<string, unknown> = {}; constructor(public props: unknown) {} setState(s: Record<string, unknown>) { this.state = { ...this.state, ...s }; } }
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the original, untyped prototype class
const Original: any = new Function('DCLogic', src + '\nreturn { Component, LF_DARK, LF_LIGHT };')(DCLogic);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function originalVals(state: Record<string, unknown>): any {
  const c = new Original.Component({});
  Object.assign(c.state, state);
  return c.renderVals();
}
const strip = <T extends object>(o: T) => JSON.parse(JSON.stringify(o)); // drops functions (event handlers)

describe('landing model matches V2.1 landing-logic.js', () => {
  test('Lightfall settings are the exact LF_DARK / LF_LIGHT objects', () => {
    expect({ ...lfOptions(true, 1440), dpr: undefined }).toEqual({ ...Original.LF_DARK, dpr: undefined });
    expect({ ...lfOptions(false, 1440), dpr: undefined }).toEqual({ ...Original.LF_LIGHT, dpr: undefined });
    expect(lfOptions(true, 1440).dpr).toBe(1.5);
    expect(lfOptions(true, 390).dpr).toBe(1);
  });

  test('week chart for 0–7 days', () => {
    for (let d = 0; d <= 7; d++) expect(strip(weekModel(d))).toEqual(strip(originalVals({ days: d }).pb));
  });

  test('interactive demo for generated entry sequences', () => {
    let seed = 7;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
    const cases: DemoEntry[][] = [SEED, [], [SEED[3]]];
    for (let i = 0; i < 60; i++) {
      let d = r() < 0.5 ? SEED.slice() : [];
      const n = Math.floor(r() * 14);
      for (let k = 0; k < n; k++) { const a = DEMO_ACTIONS[Math.floor(r() * 4)]; d = [{ label: a[0], amt: a[1], cat: a[2] }, ...d]; }
      cases.push(d);
    }
    for (const demo of cases) {
      const o = originalVals({ demo });
      const { totals: _t, ...mine } = demoModel(demo);
      void _t;
      const theirs = strip(o.dm);
      const ours = strip(mine);
      // Our acts carry the raw amount/category used by the click handler; compare the rendered fields.
      ours.acts = ours.acts.map((a: Record<string, unknown>) => ({ label: a.label, amt: a.amt, color: a.color }));
      expect(ours).toEqual(theirs);
      expect(demoChanged(demo)).toBe(o.demoChanged);
    }
  });

  test('savings sliders across the full slider ranges', () => {
    for (let cur = 0; cur <= 10000; cur += 650) for (let tgt = 500; tgt <= 10000; tgt += 1300) for (const days of [1, 2, 7, 25, 60, 90]) {
      expect(strip(savingsModel({ cur, tgt, days }))).toEqual(strip(originalVals({ sv: { cur, tgt, days } }).sv));
    }
  });
});

describe('landing arithmetic (worked examples)', () => {
  test('seed demo', () => {
    const dm = demoModel(SEED);
    expect([dm.balText, dm.inText, dm.outText]).toEqual(['₹190', '₹500', '₹310']);
    expect(dm.pctText).toBe('19%');
    expect(dm.shareCalc).toBe('Entertainment: ₹150 ÷ ₹310 × 100 = 48%');
    expect(dm.insight).toBe('(₹1,000 − ₹190) ÷ 20 days = ₹41 a day, rounded up');
  });

  test('entries beyond the visible six still count', () => {
    let demo = SEED.slice();
    for (let i = 0; i < 5; i++) demo = [{ label: 'Pocket money', amt: 500, cat: 'Income' }, ...demo];
    const dm = demoModel(demo);
    expect(dm.rows).toHaveLength(6);
    expect(dm.moreText).toBe('3 earlier entries not listed, still counted');
    expect(dm.inText).toBe('₹3,000');
    expect(dm.outText).toBe('₹310');
    expect(dm.pctText).toBe('100%');
    expect(dm.insight).toBe('Goal reached. Progress stops at 100%.');
  });

  test('savings preview', () => {
    expect(savingsModel(SAVINGS_START).dailyText).toBe('₹102');
    expect(savingsModel(SAVINGS_START).formula).toBe('(₹5,000 − ₹2,450) ÷ 25 days = ₹102, rounded up');
    expect(savingsModel({ cur: 6000, tgt: 5000, days: 10 }).dailyText).toBe('Done');
  });

  test('full week', () => {
    expect(weekModel(7).totalText).toBe('₹1,130');
    expect(weekModel(7).caption).toBe('One week. Food alone: ₹520.');
  });
});
