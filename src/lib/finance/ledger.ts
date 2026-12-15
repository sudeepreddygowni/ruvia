// Ledger calculations (F2, F4, F5, F6 maths), ported unchanged from V2.1 finance-engine.js.
// Every amount is integer paise; percentages are only computed for display.
import type { Goal, Transaction } from '../../types/ledger';
import { addDays, daysBetween, today } from '../dates/dates';
import { CAT_COLORS } from './categories';

export interface CategoryTotal {
  name: string;
  paise: number;
  /** Share of all recorded spending, 0–100 (unrounded). */
  pct: number;
  color: string;
}

export interface Summary {
  income: number;
  expense: number;
  balance: number;
  /** Expense categories, largest first. */
  cats: CategoryTotal[];
}

/** Totals over every transaction: money received, money spent, available balance, spending by category. */
export function summary(txs: Transaction[]): Summary {
  let income = 0, expense = 0;
  const byCat: Record<string, number> = {};
  txs.forEach((t) => {
    if (t.type === 'income') income += t.amountPaise;
    else { expense += t.amountPaise; byCat[t.category] = (byCat[t.category] || 0) + t.amountPaise; }
  });
  const cats = Object.keys(byCat).map((c) => ({
    name: c, paise: byCat[c], pct: expense ? byCat[c] / expense * 100 : 0, color: CAT_COLORS[c] || '#888',
  })).sort((a, b) => b.paise - a.paise);
  return { income, expense, balance: income - expense, cats };
}

export type GoalStatus = 'achieved' | 'expired' | 'today' | 'active';

export type GoalState =
  | { state: 'none' }
  | {
      state: GoalStatus;
      saved: number;
      pctRaw: number;
      pct: number;
      remaining: number;
      days: number;
      dailyPaise: number;
      /** Daily requirement rounded up to the next whole rupee. */
      dailyRupees: number;
      negative: boolean;
    };

/** Goal progress from the available balance (a negative balance counts as ₹0 saved). */
export function goalState(goal: Goal | null | undefined, balancePaise: number, todayS?: string): GoalState {
  if (!goal) return { state: 'none' };
  const t = todayS || today();
  const saved = Math.max(0, balancePaise);
  const pctRaw = goal.targetPaise ? saved / goal.targetPaise * 100 : 0;
  const remaining = Math.max(0, goal.targetPaise - saved);
  const days = daysBetween(t, goal.targetDate);
  let st: GoalStatus, dailyPaise = 0, dailyRupees = 0;
  if (remaining === 0) st = 'achieved';
  else if (days < 0) st = 'expired';
  else if (days === 0) { st = 'today'; dailyPaise = remaining; dailyRupees = Math.ceil(remaining / 100); }
  else { st = 'active'; dailyPaise = Math.ceil(remaining / days); dailyRupees = Math.ceil(remaining / days / 100); }
  return {
    state: st, saved, pctRaw, pct: Math.min(100, pctRaw), remaining,
    days, dailyPaise, dailyRupees, negative: balancePaise < 0,
  };
}

export interface Weekly {
  cur: number;
  prev: number;
  /** Percentage change, or null when the previous 7 days have no spending. */
  change: number | null;
  curStart: string;
  curEnd: string;
  prevStart: string;
  prevEnd: string;
}

/** "This week" = the last 7 calendar days including today, compared with the 7 days before. */
export function weekly(txs: Transaction[], todayS?: string): Weekly {
  const t = todayS || today();
  const curStart = addDays(t, -6), prevStart = addDays(t, -13), prevEnd = addDays(t, -7);
  let cur = 0, prev = 0;
  txs.forEach((x) => {
    if (x.type !== 'expense') return;
    if (x.date >= curStart && x.date <= t) cur += x.amountPaise;
    else if (x.date >= prevStart && x.date <= prevEnd) prev += x.amountPaise;
  });
  const change = prev > 0 ? (cur - prev) / prev * 100 : null;
  return { cur, prev, change, curStart, curEnd: t, prevStart, prevEnd };
}

/** 13 fictional records and a sample goal, dated relative to today and labelled source: 'sample'. */
export function sampleData(todayS?: string): { txs: Transaction[]; goal: Goal } {
  const t = todayS || today();
  const rows: [number, 'income' | 'expense', string, number, string][] = [
    [-19, 'income', 'Pocket money', 150000, 'Monthly pocket money'],
    [-17, 'expense', 'Travel', 16000, 'Bus pass top-up'],
    [-15, 'expense', 'Food and snacks', 12000, 'Canteen lunch'],
    [-13, 'expense', 'Entertainment', 30000, 'Movie with friends'],
    [-12, 'income', 'Gifts', 100000, 'Birthday gift from Nani'],
    [-10, 'expense', 'Food and snacks', 25000, 'Snacks for study group'],
    [-9, 'expense', 'Other expenses', 20500, 'Phone cover'],
    [-8, 'income', 'Rewards', 50000, 'Science fair prize'],
    [-6, 'expense', 'Travel', 25000, 'Auto rides this week'],
    [-5, 'income', 'Pocket money', 150000, 'Mid-month pocket money'],
    [-4, 'expense', 'Food and snacks', 18000, 'Juice and samosa'],
    [-2, 'expense', 'Entertainment', 31500, 'Game top-up'],
    [-1, 'expense', 'Food and snacks', 27000, 'Pizza night share'],
  ];
  const stamp = Date.now();
  const txs = rows.map((r, i) => ({
    id: 's' + stamp + '_' + i, date: addDays(t, r[0]), type: r[1], category: r[2], amountPaise: r[3], note: r[4], source: 'sample',
  }));
  const goal: Goal = { id: 'g' + stamp, name: 'Wireless headphones', targetPaise: 500000, targetDate: addDays(t, 25), source: 'sample' };
  return { txs, goal };
}

/** F2 order: newest date first; same-date records newest-created first. Returns a new array. */
export function sortTx(txs: Transaction[]): Transaction[] {
  return txs.slice().sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.created || 0) - (a.created || 0);
  });
}

export interface TxFilter {
  q?: string;
  type?: 'all' | 'income' | 'expense' | string;
  category?: string;
  range?: 'all' | 'today' | '7d' | 'month' | 'custom' | string;
  from?: string;
  to?: string;
  /** RUVIA-005C: 'own' = everything except fictional samples; 'sample' = only samples. */
  source?: 'all' | 'own' | 'sample' | string;
  /** RUVIA-005E: only the records of one CSV import (its batch id); '' or absent = no restriction. */
  batch?: string;
}

/** F4: search (note, category, type words), type, category and date range. */
export function filterTx(txs: Transaction[], f: TxFilter, todayS?: string): Transaction[] {
  const t = todayS || today();
  const q = (f.q || '').trim().toLowerCase();
  let from: string | null = null, to: string | null = null;
  if (f.range === 'today') { from = to = t; }
  else if (f.range === '7d') { from = addDays(t, -6); to = t; }
  else if (f.range === 'month') { from = t.slice(0, 8) + '01'; to = t; }
  else if (f.range === 'custom') { from = f.from || null; to = f.to || null; }
  return txs.filter((x) => {
    if (f.type && f.type !== 'all' && x.type !== f.type) return false;
    if (f.category && f.category !== 'all' && x.category !== f.category) return false;
    if (f.source === 'own' && x.source === 'sample') return false;
    if (f.source === 'sample' && x.source !== 'sample') return false;
    if (f.batch && (!x.batch || x.batch.id !== f.batch)) return false;
    if (from && x.date < from) return false;
    if (to && x.date > to) return false;
    if (q) {
      const hay = ((x.note || '') + ' ' + x.category + ' ' + (x.type === 'income' ? 'income money in' : 'expense money out')).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  });
}
