// Storage contract (ruvia.v1 / ruvia.theme), matching V2.1 workspace-logic load() and persist().
import { describe, expect, test } from 'vitest';
import { RV } from '../../src/lib/finance/index.ts';
import { LEDGER_KEY, loadLedger, persistLedger, withoutSamples, type StorageLike } from '../../src/lib/storage/ledgerStorage.ts';
import { THEME_KEY, readThemePref, resolveDark, writeThemePref } from '../../src/lib/storage/theme.ts';

function memory(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}
const broken: StorageLike = {
  getItem: () => { throw new Error('SecurityError'); },
  setItem: () => { throw new Error('QuotaExceededError'); },
  removeItem: () => { throw new Error('SecurityError'); },
};
const T = '2026-12-12';

describe('ledger storage', () => {
  test('keys are unchanged from V2.1', () => {
    expect(LEDGER_KEY).toBe('ruvia.v1');
    expect(THEME_KEY).toBe('ruvia.theme');
  });

  test('missing key loads an empty ledger', () => {
    expect(loadLedger(memory())).toEqual({ status: 'ok', txs: [], goal: null, skipped: 0 });
  });

  test('persist writes the exact V2.1 shape and reloads it', () => {
    const s = memory();
    const { txs, goal } = RV.sampleData(T);
    expect(persistLedger(txs, goal, s)).toBe(true);
    const saved = JSON.parse(s.data[LEDGER_KEY]);
    expect(Object.keys(saved)).toEqual(['app', 'version', 'savedAt', 'transactions', 'goal']);
    expect(saved.app).toBe('RUVIA');
    expect(saved.version).toBe(1);
    expect(Number.isNaN(Date.parse(saved.savedAt))).toBe(false);
    const back = loadLedger(s);
    expect(back.status).toBe('ok');
    expect(back.txs).toHaveLength(13);
    expect(back.goal).toEqual(goal);
  });

  test('a V2.1 record written by the prototype loads unchanged', () => {
    const v21 = '{"app":"RUVIA","version":1,"savedAt":"2026-12-12T10:00:00.000Z","transactions":[{"id":"tabc","date":"2026-12-12","type":"income","category":"Pocket money","amountPaise":50000,"note":"","source":"manual","created":1765533600000}],"goal":null}';
    const r = loadLedger(memory({ [LEDGER_KEY]: v21 }));
    expect(r).toEqual({ status: 'ok', goal: null, skipped: 0, txs: [{ id: 'tabc', date: '2026-12-12', type: 'income', category: 'Pocket money', amountPaise: 50000, note: '', source: 'manual', created: 1765533600000 }] });
  });

  test('corrupt data is reported, kept and not overwritten by loading', () => {
    for (const raw of ['{oops', '[]', '{"app":"Other","transactions":[]}', 'null']) {
      const s = memory({ [LEDGER_KEY]: raw });
      const r = loadLedger(s);
      expect(r.status).toBe('corrupt');
      if (r.status === 'corrupt') expect(r.raw).toBe(raw);
      expect(s.data[LEDGER_KEY]).toBe(raw);
    }
  });

  test('invalid single records are skipped and counted', () => {
    const { txs } = RV.sampleData(T);
    const s = memory({ [LEDGER_KEY]: JSON.stringify({ app: 'RUVIA', version: 1, transactions: [...txs, { id: 'bad', amountPaise: -1 }], goal: null }) });
    const r = loadLedger(s);
    expect(r.status === 'ok' && r.skipped).toBe(1);
    expect(r.txs).toHaveLength(13);
  });

  test('unavailable storage never reports a save', () => {
    expect(loadLedger(broken).status).toBe('unavailable');
    expect(loadLedger(null).status).toBe('unavailable');
    expect(persistLedger([], null, broken)).toBe(false);
    expect(persistLedger([], null, null)).toBe(false);
  });

  test('sample records can be separated from the user\'s own', () => {
    const { txs } = RV.sampleData(T);
    const mine = { id: 'm1', date: T, type: 'expense' as const, category: 'Travel', amountPaise: 100, source: 'manual' };
    expect(withoutSamples([...txs, mine])).toEqual([mine]);
  });
});

describe('theme storage', () => {
  test('reads valid values and falls back to system', () => {
    expect(readThemePref(memory())).toBe('system');
    expect(readThemePref(memory({ [THEME_KEY]: 'dark' }))).toBe('dark');
    expect(readThemePref(memory({ [THEME_KEY]: 'light' }))).toBe('light');
    expect(readThemePref(memory({ [THEME_KEY]: 'purple' }))).toBe('system');
    expect(readThemePref(broken)).toBe('system');
  });

  test('writes and survives a blocked store', () => {
    const s = memory();
    expect(writeThemePref('dark', s)).toBe(true);
    expect(s.data[THEME_KEY]).toBe('dark');
    expect(writeThemePref('dark', broken)).toBe(false);
  });

  test('resolves system preference', () => {
    expect(resolveDark('system', true)).toBe(true);
    expect(resolveDark('system', false)).toBe(false);
    expect(resolveDark('light', true)).toBe(false);
    expect(resolveDark('dark', false)).toBe(true);
  });
});

// RUVIA-003 security review: the exported CSV never lets a spreadsheet run a note as a formula.
describe('CSV export formula protection', () => {
  const tx = (note: string, i: number) => ({ id: 't' + i, date: '2026-12-0' + (i + 1), type: 'expense' as const, category: 'Food and snacks', amountPaise: 1000 + i, note, created: 1 + i });
  test('cells starting with = + - @ tab or CR are prefixed with an apostrophe; quotes and line breaks are quoted', async () => {
    const { toCSVExport } = await import('../../src/lib/import/csv.ts');
    const notes = ['=1+1', '+SUM(A1)', '-2', '@cmd', '\tx', '\rx', 'say "hi", ok', 'line\nbreak', 'plain'];
    const rows = toCSVExport(notes.map(tx)).split('\n');
    expect(rows[0]).toBe('date,type,category,amount,note');
    const body = toCSVExport(notes.map(tx));
    expect(body).toContain(",'=1+1");
    expect(body).toContain(",'+SUM(A1)");
    expect(body).toContain(",'-2");
    expect(body).toContain(",'@cmd");
    expect(body).toContain(",'\tx");
    expect(body).toContain(',"\'\rx"');
    expect(body).toContain(',"say ""hi"", ok"');
    expect(body).toContain(',"line\nbreak"');
    expect(body).toMatch(/,plain$/m);
    // No exported cell starts with a formula trigger.
    for (const line of rows.slice(1)) for (const cell of line.split(',')) expect(cell).not.toMatch(/^[=+@]/);
  });
});
