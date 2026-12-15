// RUVIA-005: restoring a backup is all-or-nothing. restoreProblems() rejects any file that holds a record or a goal
// the app's own forms could not have created; valid historical backups (expired goals, records without `created`)
// still restore. Loading `ruvia.v1` at start-up keeps using the lenient validateBackup (tested in storage.test.ts).
import { describe, expect, test } from 'vitest';
import { sampleData } from '../../src/lib/finance/ledger.ts';
import { restoreProblemMessage, restoreProblems, validateBackup } from '../../src/lib/storage/backup.ts';

const TODAY = '2026-12-15';
const tx = (over: Record<string, unknown> = {}) => ({ id: 't1', date: '2026-12-10', type: 'expense', category: 'Travel', amountPaise: 4500, note: 'Bus', source: 'manual', created: 1765000000000, ...over });
const file = (transactions: unknown[], goal: unknown = null) => ({ app: 'RUVIA', version: 1, exportedAt: '2026-12-15T10:00:00.000Z', transactions, goal });

describe('restoreProblems: valid backups restore', () => {
  test('a backup made by the app (sample data and its goal) has no problems', () => {
    const s = sampleData(TODAY);
    const f = file(s.txs, s.goal);
    expect(restoreProblems(f, TODAY)).toEqual([]);
    expect(validateBackup(f)).toMatchObject({ bad: 0 });
  });
  test('an expired goal, a record dated today, and an older record without created/source/note are valid', () => {
    const f = file([tx({ id: 'a', date: TODAY }), { id: 'b', date: '2000-01-01', type: 'income', category: 'Gifts', amountPaise: 100000000 }],
      { id: 'g1', name: 'Bicycle', targetPaise: 500000, targetDate: '2026-11-30' });
    expect(restoreProblems(f, TODAY)).toEqual([]);
  });
  test('an empty ledger with no goal is valid', () => {
    expect(restoreProblems(file([]), TODAY)).toEqual([]);
    expect(restoreProblems({ app: 'RUVIA', transactions: [] }, TODAY)).toEqual([]);
  });
});

describe('restoreProblems: invalid backups are rejected', () => {
  test.each([
    ['duplicate id', [tx({ id: 'x' }), tx({ id: 'x' })], 'record 2 repeats the id of record 1'],
    ['missing id', [tx({ id: '' })], 'record 1 has no id'],
    ['creation time not a number', [tx({ created: 'yesterday' })], 'record 1 has an invalid creation time'],
    ['negative creation time', [tx({ created: -5 })], 'record 1 has an invalid creation time'],
    ['fractional creation time', [tx({ created: 1.5 })], 'record 1 has an invalid creation time'],
    ['future date', [tx({ date: '2026-12-16' })], 'record 1 is dated in the future'],
    ['impossible date', [tx({ date: '2026-02-30' })], 'record 1 has an invalid date'],
    ['date before 2000', [tx({ date: '1999-12-31' })], 'record 1 is dated before 2000'],
    ['zero amount', [tx({ amountPaise: 0 })], 'record 1 has an amount outside ₹0.01 to ₹10,00,000'],
    ['amount above ₹10,00,000', [tx({ amountPaise: 100000001 })], 'record 1 has an amount outside ₹0.01 to ₹10,00,000'],
    ['fractional paise', [tx({ amountPaise: 10.5 })], 'record 1 has an amount outside ₹0.01 to ₹10,00,000'],
    ['category of the other type', [tx({ category: 'Pocket money' })], 'record 1 has a category that does not match its type'],
    ['unknown type', [tx({ type: 'transfer' })], 'record 1 is neither money in nor money out'],
    ['note over 120 characters', [tx({ note: 'n'.repeat(121) })], 'record 1 has a note that is not text of up to 120 characters'],
    ['not an object', ['hello'], 'record 1 is not a transaction'],
  ])('%s', (_name, transactions, problem) => {
    expect(restoreProblems(file(transactions), TODAY)).toEqual([problem]);
  });

  test.each([
    ['blank name', { name: '   ', targetPaise: 500000, targetDate: '2027-01-08' }, 'the goal has no name'],
    ['name over 40 characters', { name: 'g'.repeat(41), targetPaise: 500000, targetDate: '2027-01-08' }, 'the goal name is longer than 40 characters'],
    ['target of zero', { name: 'Bike', targetPaise: 0, targetDate: '2027-01-08' }, 'the goal target is outside ₹0.01 to ₹10,00,000'],
    ['target above ₹10,00,000', { name: 'Bike', targetPaise: 100000001, targetDate: '2027-01-08' }, 'the goal target is outside ₹0.01 to ₹10,00,000'],
    ['target as text', { name: 'Bike', targetPaise: '5000', targetDate: '2027-01-08' }, 'the goal target is outside ₹0.01 to ₹10,00,000'],
    ['impossible target date', { name: 'Bike', targetPaise: 500000, targetDate: '2027-02-29' }, 'the goal has an invalid target date'],
  ])('goal: %s', (_name, goal, problem) => {
    expect(restoreProblems(file([tx()], goal), TODAY)).toEqual([problem]);
  });

  test('a file that is not RUVIA data is reported as such', () => {
    expect(restoreProblems({ app: 'Other', transactions: [] }, TODAY)).toEqual(['it is not a RUVIA backup file']);
    expect(restoreProblems(null, TODAY)).toEqual(['it is not a RUVIA backup file']);
  });

  test('the message lists up to three problems and counts the rest', () => {
    const p = restoreProblems(file([tx({ id: 'a', date: '2030-01-01' }), tx({ id: 'a' }), tx({ id: 'c', amountPaise: -1 }), tx({ id: 'd', created: 'x' })], { name: '', targetPaise: 1, targetDate: '2027-01-01' }), TODAY);
    expect(p).toHaveLength(5);
    expect(restoreProblemMessage(p)).toBe('This backup has 5 problems: record 1 is dated in the future; record 2 repeats the id of record 1; record 3 has an amount outside ₹0.01 to ₹10,00,000; and 2 more.');
    expect(restoreProblemMessage(['the goal has no name'])).toBe('This backup has 1 problem: the goal has no name.');
  });
});
