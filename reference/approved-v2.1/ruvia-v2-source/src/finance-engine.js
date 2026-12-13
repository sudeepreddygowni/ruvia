var RV = (function () {
  var INCOME_CATS = ['Pocket money', 'Gifts', 'Rewards', 'Other income'];
  var EXPENSE_CATS = ['Food and snacks', 'Travel', 'Books and education', 'Entertainment', 'Shopping', 'Subscriptions', 'Other expenses'];
  var MAX_PAISE = 100000000; // ₹10,00,000 per entry
  var CAT_COLORS = {
    'Food and snacks': '#5825D1', 'Entertainment': '#FF952E', 'Travel': '#2C8C99',
    'Other expenses': '#9A93A8', 'Books and education': '#B79CF2', 'Shopping': '#C2410C', 'Subscriptions': '#1F2A6B'
  };
  var CAT_ICON = {
    'Pocket money': 'wallet', 'Gifts': 'gift', 'Rewards': 'star', 'Other income': 'plus',
    'Food and snacks': 'food', 'Travel': 'bus', 'Books and education': 'book', 'Entertainment': 'ticket',
    'Shopping': 'bag', 'Subscriptions': 'repeat', 'Other expenses': 'dot'
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dateStr(new Date()); }
  function parseDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }
  function dayNum(s) { var p = s.split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); }
  function daysBetween(a, b) { return dayNum(b) - dayNum(a); }

  function inr(paise, opts) {
    opts = opts || {};
    var neg = paise < 0, abs = Math.abs(paise);
    var rupees = Math.floor(abs / 100), p = abs % 100;
    var s = String(rupees), last3 = s.slice(-3), rest = s.slice(0, -3);
    if (rest) last3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    var out = '₹' + last3 + ((opts.paise || p) && opts.paise !== false ? '.' + pad(p) : '');
    if (opts.sign) return (neg ? '−' : '+') + out;
    return (neg ? '−' : '') + out;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(s, withYear) {
    var d = parseDate(s); if (!d) return s;
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + (withYear === false ? '' : ' ' + d.getFullYear());
  }

  function parseAmount(str) {
    var s = String(str == null ? '' : str).trim().replace(/,/g, '').replace(/^₹\s*/, '');
    if (s === '') return { error: 'Enter an amount.' };
    if (/^-/.test(s)) return { error: 'Amount must be positive. Choose Money in or Money out instead of a minus sign.' };
    if (!/^\d+(\.\d+)?$/.test(s)) return { error: 'Use numbers only, like 150 or 150.50.' };
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return { error: 'Use at most two decimal places.' };
    var parts = s.split('.');
    if (parts[0].length > 9) return { error: 'That amount is beyond the supported range (up to ₹10,00,000).' };
    var paise = parseInt(parts[0], 10) * 100 + (parts[1] ? parseInt((parts[1] + '0').slice(0, 2), 10) : 0);
    if (paise <= 0) return { error: 'Amount must be more than ₹0.' };
    if (paise > MAX_PAISE) return { error: 'That amount is beyond the supported range (up to ₹10,00,000).' };
    return { paise: paise };
  }

  function validateTx(f, todayS) {
    todayS = todayS || today();
    var errors = {};
    if (f.type !== 'income' && f.type !== 'expense') errors.type = 'Choose Money in or Money out.';
    var a = parseAmount(f.amount);
    if (a.error) errors.amount = a.error;
    var cats = f.type === 'income' ? INCOME_CATS : EXPENSE_CATS;
    if (!f.category) errors.category = 'Choose a category.';
    else if (cats.indexOf(f.category) < 0) errors.category = 'Choose a category that matches the transaction type.';
    if (!f.date) errors.date = 'Choose a date.';
    else if (!parseDate(f.date)) errors.date = 'That date does not exist. Check the day and month.';
    else if (f.date > todayS) errors.date = 'Completed transactions cannot be in the future.';
    else if (f.date < '2000-01-01') errors.date = 'Choose a date from 2000 onwards.';
    if (f.note && f.note.length > 120) errors.note = 'Keep the note under 120 characters.';
    var ok = Object.keys(errors).length === 0;
    return { ok: ok, errors: errors, paise: a.paise };
  }

  function summary(txs) {
    var income = 0, expense = 0, byCat = {};
    txs.forEach(function (t) {
      if (t.type === 'income') income += t.amountPaise;
      else { expense += t.amountPaise; byCat[t.category] = (byCat[t.category] || 0) + t.amountPaise; }
    });
    var cats = Object.keys(byCat).map(function (c) {
      return { name: c, paise: byCat[c], pct: expense ? byCat[c] / expense * 100 : 0, color: CAT_COLORS[c] || '#888' };
    }).sort(function (a, b) { return b.paise - a.paise; });
    return { income: income, expense: expense, balance: income - expense, cats: cats };
  }

  function goalState(goal, balancePaise, todayS) {
    if (!goal) return { state: 'none' };
    todayS = todayS || today();
    var saved = Math.max(0, balancePaise);
    var pctRaw = goal.targetPaise ? saved / goal.targetPaise * 100 : 0;
    var remaining = Math.max(0, goal.targetPaise - saved);
    var days = daysBetween(todayS, goal.targetDate);
    var st, dailyPaise = 0, dailyRupees = 0;
    if (remaining === 0) st = 'achieved';
    else if (days < 0) st = 'expired';
    else if (days === 0) { st = 'today'; dailyPaise = remaining; dailyRupees = Math.ceil(remaining / 100); }
    else { st = 'active'; dailyPaise = Math.ceil(remaining / days); dailyRupees = Math.ceil(remaining / days / 100); }
    return {
      state: st, saved: saved, pctRaw: pctRaw, pct: Math.min(100, pctRaw), remaining: remaining,
      days: days, dailyPaise: dailyPaise, dailyRupees: dailyRupees, negative: balancePaise < 0
    };
  }

  function weekly(txs, todayS) {
    todayS = todayS || today();
    var curStart = addDays(todayS, -6), prevStart = addDays(todayS, -13), prevEnd = addDays(todayS, -7);
    var cur = 0, prev = 0;
    txs.forEach(function (t) {
      if (t.type !== 'expense') return;
      if (t.date >= curStart && t.date <= todayS) cur += t.amountPaise;
      else if (t.date >= prevStart && t.date <= prevEnd) prev += t.amountPaise;
    });
    var change = prev > 0 ? (cur - prev) / prev * 100 : null;
    return { cur: cur, prev: prev, change: change, curStart: curStart, curEnd: todayS, prevStart: prevStart, prevEnd: prevEnd };
  }

  function sampleData(todayS) {
    todayS = todayS || today();
    var rows = [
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
      [-1, 'expense', 'Food and snacks', 27000, 'Pizza night share']
    ];
    var stamp = Date.now();
    var txs = rows.map(function (r, i) {
      return { id: 's' + stamp + '_' + i, date: addDays(todayS, r[0]), type: r[1], category: r[2], amountPaise: r[3], note: r[4], source: 'sample' };
    });
    var goal = { id: 'g' + stamp, name: 'Wireless headphones', targetPaise: 500000, targetDate: addDays(todayS, 25) };
    return { txs: txs, goal: goal };
  }

  function sortTx(txs) {
    return txs.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.created || 0) - (a.created || 0);
    });
  }

  function filterTx(txs, f, todayS) {
    todayS = todayS || today();
    var q = (f.q || '').trim().toLowerCase();
    var from = null, to = null;
    if (f.range === 'today') { from = to = todayS; }
    else if (f.range === '7d') { from = addDays(todayS, -6); to = todayS; }
    else if (f.range === 'month') { from = todayS.slice(0, 8) + '01'; to = todayS; }
    else if (f.range === 'custom') { from = f.from || null; to = f.to || null; }
    return txs.filter(function (t) {
      if (f.type && f.type !== 'all' && t.type !== f.type) return false;
      if (f.category && f.category !== 'all' && t.category !== f.category) return false;
      if (from && t.date < from) return false;
      if (to && t.date > to) return false;
      if (q) {
        var hay = ((t.note || '') + ' ' + t.category + ' ' + (t.type === 'income' ? 'income money in' : 'expense money out')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  // ---------- CSV ----------
  function parseCSV(text) {
    var rows = [], row = [], cell = '', i = 0, q = false;
    text = String(text).replace(/^﻿/, '');
    while (i < text.length) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else {
        if (c === '"') q = true;
        else if (c === ',') { row.push(cell); cell = ''; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          row.push(cell); rows.push(row); row = []; cell = '';
        } else cell += c;
      }
      i++;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ''; }); });
  }

  function normType(s) {
    s = String(s || '').trim().toLowerCase();
    if (['income', 'in', 'money in', 'credit', 'cr'].indexOf(s) >= 0) return 'income';
    if (['expense', 'out', 'money out', 'debit', 'dr', 'spent'].indexOf(s) >= 0) return 'expense';
    return '';
  }
  function normCat(s, type) {
    s = String(s || '').trim().toLowerCase();
    var list = type === 'income' ? INCOME_CATS : type === 'expense' ? EXPENSE_CATS : [];
    for (var i = 0; i < list.length; i++) if (list[i].toLowerCase() === s) return list[i];
    var alias = { food: 'Food and snacks', snacks: 'Food and snacks', books: 'Books and education', education: 'Books and education', other: type === 'income' ? 'Other income' : 'Other expenses', gift: 'Gifts', reward: 'Rewards', pocket: 'Pocket money' };
    if (alias[s] && list.indexOf(alias[s]) >= 0) return alias[s];
    return '';
  }
  function normDate(s) {
    s = String(s || '').trim();
    var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (m) s = m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]); // DD/MM/YYYY (Indian order)
    return s;
  }
  function dupKey(t) { return t.date + '|' + t.type + '|' + t.amountPaise + '|' + (t.note || '').trim().toLowerCase(); }

  function importPreview(text, existing, todayS) {
    var rows = parseCSV(text);
    if (!rows.length) return { error: 'empty', message: 'This file is empty. Add a header row and at least one transaction.' };
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var idx = { date: head.indexOf('date'), type: head.indexOf('type'), category: head.indexOf('category'), amount: head.indexOf('amount'), note: head.indexOf('note') };
    var missing = ['date', 'type', 'category', 'amount'].filter(function (k) { return idx[k] < 0; });
    if (missing.length) return { error: 'structure', message: 'The header row is missing: ' + missing.join(', ') + '. Expected columns: date, type, category, amount, note.' };
    if (rows.length < 2) return { error: 'empty', message: 'The file has a header row but no transactions.' };
    var seen = {};
    (existing || []).forEach(function (t) { seen[dupKey(t)] = 'saved'; });
    var out = rows.slice(1).map(function (r, n) {
      var type = normType(r[idx.type]);
      var form = { type: type, date: normDate(r[idx.date]), category: normCat(r[idx.category], type), amount: (r[idx.amount] || '').trim(), note: idx.note >= 0 ? (r[idx.note] || '').trim() : '' };
      var v = validateTx(form, todayS);
      var rec = { line: n + 2, raw: r.join(', '), form: form, errors: v.errors, valid: v.ok, paise: v.paise, dup: '' };
      if (v.ok) {
        var k = dupKey({ date: form.date, type: type, amountPaise: v.paise, note: form.note });
        if (seen[k]) rec.dup = seen[k] === 'saved' ? 'Already in your records' : 'Repeated in this file';
        else seen[k] = 'file';
      }
      rec.include = rec.valid && !rec.dup;
      return rec;
    });
    return { rows: out };
  }

  function toCSV(txs) {
    var esc = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lines = ['date,type,category,amount,note'];
    sortTx(txs).forEach(function (t) { lines.push([t.date, t.type, t.category, (t.amountPaise / 100).toFixed(2), t.note || ''].map(esc).join(',')); });
    return lines.join('\n');
  }

  function validateBackup(obj) {
    if (!obj || obj.app !== 'RUVIA' || !Array.isArray(obj.transactions)) return { error: 'This is not a RUVIA backup file.' };
    var bad = 0, txs = [];
    obj.transactions.forEach(function (t) {
      var ok = t && typeof t.id === 'string' && (t.type === 'income' || t.type === 'expense') && parseDate(t.date) &&
        Number.isInteger(t.amountPaise) && t.amountPaise > 0 && t.amountPaise <= MAX_PAISE &&
        (t.type === 'income' ? INCOME_CATS : EXPENSE_CATS).indexOf(t.category) >= 0;
      if (ok) txs.push({ id: t.id, date: t.date, type: t.type, category: t.category, amountPaise: t.amountPaise, note: String(t.note || '').slice(0, 120), source: t.source || 'manual', created: t.created || 0 });
      else bad++;
    });
    var goal = null, g = obj.goal;
    if (g && typeof g.name === 'string' && Number.isInteger(g.targetPaise) && g.targetPaise > 0 && parseDate(g.targetDate)) goal = { id: g.id || 'g' + Date.now(), name: g.name.slice(0, 40), targetPaise: g.targetPaise, targetDate: g.targetDate };
    return { txs: txs, goal: goal, bad: bad };
  }

  return {
    INCOME_CATS: INCOME_CATS, EXPENSE_CATS: EXPENSE_CATS, CAT_COLORS: CAT_COLORS, CAT_ICON: CAT_ICON, MAX_PAISE: MAX_PAISE,
    today: today, addDays: addDays, daysBetween: daysBetween, parseDate: parseDate, inr: inr, fmtDate: fmtDate,
    parseAmount: parseAmount, validateTx: validateTx, summary: summary, goalState: goalState, weekly: weekly,
    sampleData: sampleData, sortTx: sortTx, filterTx: filterTx, parseCSV: parseCSV, importPreview: importPreview,
    toCSV: toCSV, validateBackup: validateBackup
  };
})();
if (typeof module !== 'undefined') module.exports = RV;
