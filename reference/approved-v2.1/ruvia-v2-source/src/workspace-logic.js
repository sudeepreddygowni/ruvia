
var RV_KEY = 'ruvia.v1', RV_THEME = 'ruvia.theme';
var IC = {
  overview: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 9h8V3h-8z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  target: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  insights: 'M4 20V11M10 20V5M16 20v-6M21 20H3M19 4l-3 3',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  help: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01',
  plus: 'M12 5v14M5 12h14', upload: 'M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 13m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
  search: 'M11 11m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M21 21l-5-5',
  sun: 'M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', x: 'M6 6l12 12M18 6L6 18',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 12l5 5L20 7', arrow: 'M5 12h14M13 6l6 6-6 6', info: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 8h.01',
  in: 'M17 7L7 17M7 9v8h8', out: 'M7 17L17 7M9 7h8v8', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  pie: 'M12 3v9h9A9 9 0 1 1 12 3zM15 3.5A9 9 0 0 1 20.5 9H15z', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', collapse: 'M15 6l-6 6 6 6', expand: 'M9 6l6 6-6 6',
  wallet: 'M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7V6a2 2 0 0 1 2-2h11v3M16 14h2',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10.5 4 7 3.5 7 6s3 1 5 1zM12 7c1.5-3 5-3.5 5-1s-3 1-5 1z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  food: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2.5-3 6h3v12', bus: 'M5 4h14v12H5zM5 11h14M8 16v3M16 16v3M8 13.5h.01M16 13.5h.01',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13', ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM14 6v12',
  bag: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2', repeat: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
  dot: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0'
};
function catIcon(c) { return IC[RV.CAT_ICON[c] || 'dot']; }
// Bezier sampler for the Savings Studio path (same curve as the SVG)
var GPATH = (function () {
  var segs = [[[20, 130], [160, 130], [200, 30], [330, 60]], [[330, 60], [460, 90], [520, 20], [580, 20]]];
  var pts = [], len = [0];
  segs.forEach(function (s, si) {
    for (var i = (si ? 1 : 0); i <= 60; i++) {
      var t = i / 60, u = 1 - t;
      pts.push([u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0],
                u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1]]);
    }
  });
  for (var i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  var total = len[len.length - 1];
  return function (pct) {
    var target = Math.max(0, Math.min(100, pct)) / 100 * total;
    for (var i = 1; i < len.length; i++) if (len[i] >= target) {
      var f = (target - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    }
    return pts[pts.length - 1];
  };
})();
function emptyForm(today) { return { type: 'expense', amount: '', category: '', date: today, note: '' }; }

class Component extends DCLogic {
  constructor(props) {
    super(props);
    var t = RV.today();
    this.state = { txs: [], goal: null, theme: 'system', sysDark: false, storageOK: true, corrupt: null, skipped: 0,
      screen: 'overview', collapsed: false, filters: { q: '', type: 'all', category: 'all', range: 'all', from: '', to: '' },
      modal: null, form: emptyForm(t), formErrors: {}, editingId: null, detailId: null, goalForm: {}, goalErrors: {}, confirm: null,
      sim: { daily: 80, cut: 0, days: null }, hoverCat: null, toast: null, imp: { rows: null, fileName: '', error: null, errorTitle: '' },
      restoreMsg: 'Replaces current records with a validated RUVIA backup.', newId: null };
  }
  componentDidMount() {
    this.reduced = false;
    try { this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    try {
      this.mq = window.matchMedia('(prefers-color-scheme: dark)');
      this.mqH = (e) => this.setState({ sysDark: e.matches });
      this.mq.addEventListener('change', this.mqH);
      this.setState({ sysDark: this.mq.matches });
    } catch (e) {}
    this.load();
    this.storageH = (e) => { if (e.key === RV_KEY || e.key === RV_THEME) this.load(); };
    window.addEventListener('storage', this.storageH);
    this.paintCounters(null);
    this._ps = this.state;
  }
  componentWillUnmount() {
    try { this.mq.removeEventListener('change', this.mqH); } catch (e) {}
    window.removeEventListener('storage', this.storageH);
    clearTimeout(this.toastT);
  }
  componentDidUpdate() {
    var ps = this._ps || this.state; this._ps = this.state;
    this.paintCounters(ps);
    var g = window.gsap;
    if (this.state.modal && !ps.modal) {
      if (g && !this.reduced && this.el_modal) g.fromTo(this.el_modal, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out' });
      var self = this;
      setTimeout(function () {
        if (self.state.modal === 'tx' && self.el_amount) self.el_amount.focus();
        else if (self.el_modal) { var f = self.el_modal.querySelector('input,button,select'); if (f) f.focus(); }
      }, 30);
    }
    if (!this.state.modal && ps.modal && this.lastFocus && this.lastFocus.focus) { try { this.lastFocus.focus(); } catch (e) {} }
    if (this.state.toast && (!ps.toast || ps.toast.id !== this.state.toast.id) && g && !this.reduced && this.el_toast) {
      g.fromTo(this.el_toast, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' });
    }
  }
  paintCounters(ps) {
    var s = RV.summary(this.state.txs), prev = ps ? RV.summary(ps.txs) : null;
    var g = window.gsap, self = this;
    [['bal', 'balance'], ['inc', 'income'], ['exp', 'expense']].forEach(function (p) {
      var el = self['el_' + p[0]]; if (!el) return;
      var to = s[p[1]], from = prev ? prev[p[1]] : to;
      var fmt = function (v) { return p[0] === 'inc' ? RV.inr(v, { sign: true }) : p[0] === 'exp' ? (v ? '−' + RV.inr(v) : RV.inr(0)) : RV.inr(v); };
      if (self['tw_' + p[0]]) { self['tw_' + p[0]].kill(); self['tw_' + p[0]] = null; }
      if (g && !self.reduced && prev && from !== to) {
        var o = { v: from };
        self['tw_' + p[0]] = g.to(o, { v: to, duration: 0.6, ease: 'power3.out', onUpdate: function () { el.textContent = fmt(Math.round(o.v)); }, onComplete: function () { el.textContent = fmt(to); } });
      } else el.textContent = fmt(to);
    });
  }
  // ---------- storage ----------
  load() {
    var st = { storageOK: true, corrupt: null, skipped: 0 }, theme = 'system';
    try {
      var raw = window.localStorage.getItem(RV_KEY);
      theme = window.localStorage.getItem(RV_THEME) || 'system';
      if (raw) {
        var obj = null; try { obj = JSON.parse(raw); } catch (e) {}
        var v = obj ? RV.validateBackup(obj) : { error: 'not JSON' };
        if (v.error) { st.corrupt = raw; st.txs = []; st.goal = null; }
        else { st.txs = v.txs; st.goal = v.goal; st.skipped = v.bad; }
      } else { st.txs = []; st.goal = null; }
    } catch (e) { st.storageOK = false; }
    st.theme = ['light', 'dark', 'system'].indexOf(theme) >= 0 ? theme : 'system';
    this.setState(st);
  }
  persist(txs, goal) {
    if (!this.state.storageOK) return false;
    try { window.localStorage.setItem(RV_KEY, JSON.stringify({ app: 'RUVIA', version: 1, savedAt: new Date().toISOString(), transactions: txs, goal: goal })); return true; }
    catch (e) { return false; }
  }
  commit(txs, goal, msg, extra) {
    var ok = this.persist(txs, goal);
    var patch = Object.assign({ txs: txs, goal: goal, corrupt: ok ? null : this.state.corrupt }, extra || {});
    if (!ok) patch.storageOK = false;
    patch.toast = { id: Date.now(), msg: ok ? msg : msg + ' Not saved: browser storage is unavailable, so this change lasts only for this visit.', kind: ok ? 'ok' : 'warn', undo: extra && extra._undo };
    delete patch._undo;
    this.setState(patch);
    clearTimeout(this.toastT);
    var self = this; this.toastT = setTimeout(function () { self.setState({ toast: null }); }, ok ? 6000 : 9000);
  }
  // ---------- actions ----------
  openModal(name, extra) {
    try { this.lastFocus = document.activeElement; } catch (e) {}
    this.setState(Object.assign({ modal: name }, extra || {}));
  }
  saveTx(e) {
    if (e && e.preventDefault) e.preventDefault();
    var f = this.state.form, v = RV.validateTx(f, RV.today());
    if (!v.ok) { this.setState({ formErrors: v.errors }); return; }
    var txs = this.state.txs.slice(), id, msg;
    if (this.state.editingId) {
      id = this.state.editingId;
      txs = txs.map(function (t) { return t.id === id ? Object.assign({}, t, { type: f.type, amountPaise: v.paise, category: f.category, date: f.date, note: f.note.trim() }) : t; });
      msg = 'Changes saved. Totals, chart, goal and alerts updated.';
    } else {
      id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      txs.push({ id: id, date: f.date, type: f.type, category: f.category, amountPaise: v.paise, note: f.note.trim(), source: 'manual', created: Date.now() });
      msg = (f.type === 'income' ? 'Money in' : 'Money out') + ' of ' + RV.inr(v.paise) + ' added.';
    }
    this.commit(txs, this.state.goal, msg, { modal: null, editingId: null, formErrors: {}, form: emptyForm(RV.today()), newId: id });
  }
  deleteTx(id) {
    var txs = this.state.txs, t = txs.find(function (x) { return x.id === id; }); if (!t) return;
    var rest = txs.filter(function (x) { return x.id !== id; }), self = this;
    this.commit(rest, this.state.goal, 'Transaction deleted. Every total was recalculated.', { modal: null, confirm: null, detailId: null,
      _undo: function () { self.commit(self.state.txs.concat([t]), self.state.goal, 'Transaction restored.'); } });
  }
  saveGoal(e) {
    if (e && e.preventDefault) e.preventDefault();
    var gf = this.state.goalForm, err = {}, today = RV.today(), a = RV.parseAmount(gf.target);
    if (!gf.name || !gf.name.trim()) err.name = 'Give your goal a name.';
    if (a.error) err.target = a.error;
    if (!gf.date) err.date = 'Choose a target date.';
    else if (!RV.parseDate(gf.date)) err.date = 'That date does not exist.';
    else if (gf.date < today && !(this.state.goal && gf.date === this.state.goal.targetDate && gf.editing)) err.date = 'Choose today or a later date.';
    if (Object.keys(err).length) { this.setState({ goalErrors: err }); return; }
    var goal = { id: (this.state.goal && this.state.goal.id) || 'g' + Date.now(), name: gf.name.trim(), targetPaise: a.paise, targetDate: gf.date };
    this.commit(this.state.txs, goal, gf.editing ? 'Goal updated.' : 'Goal created.', { modal: null, goalErrors: {}, sim: { daily: this.state.sim.daily, cut: this.state.sim.cut, days: null } });
  }
  loadSample() {
    var sd = RV.sampleData(RV.today()), hadGoal = !!this.state.goal;
    var txs = this.state.txs.concat(sd.txs), goal = this.state.goal || sd.goal;
    this.commit(txs, goal, 'Loaded 13 fictional sample records' + (hadGoal ? '. Your goal was kept.' : ' and a sample goal.'), { modal: null, screen: this.state.screen === 'settings' ? 'settings' : 'overview' });
  }
  setFilter(patch) { this.setState({ filters: Object.assign({}, this.state.filters, patch) }); }
  goCategory(name) { this.setState({ screen: 'transactions', filters: { q: '', type: 'expense', category: name, range: 'all', from: '', to: '' }, hoverCat: null }); }
  readFile(file, cb) {
    var r = new FileReader();
    r.onload = function () { cb(null, String(r.result)); };
    r.onerror = function () { cb('read'); };
    r.readAsText(file);
  }
  setImport(rows, extra) { this.setState({ imp: Object.assign({}, this.state.imp, { rows: rows }, extra || {}) }); }
  revalidateRow(i, patch) {
    var rows = this.state.imp.rows.slice(), r = Object.assign({}, rows[i]), form = Object.assign({}, r.form, patch);
    if (patch.type !== undefined && (form.type === 'income' ? RV.INCOME_CATS : RV.EXPENSE_CATS).indexOf(form.category) < 0) form.category = '';
    var v = RV.validateTx(form, RV.today());
    r.form = form; r.errors = v.errors; r.valid = v.ok; r.paise = v.paise;
    var self = this, key = function (f, p) { return f.date + '|' + f.type + '|' + p + '|' + (f.note || '').trim().toLowerCase(); };
    r.dup = '';
    if (v.ok) {
      var k = key(form, v.paise);
      if (self.state.txs.some(function (t) { return key(t, t.amountPaise) === k; })) r.dup = 'Already in your records';
      else if (rows.some(function (o, j) { return j < i && o.valid && key(o.form, o.paise) === k; })) r.dup = 'Repeated in this file';
    }
    r.include = r.valid && (patch.include !== undefined ? !!patch.include : !r.dup);
    rows[i] = r; this.setImport(rows);
  }
  importConfirm() {
    var rows = (this.state.imp.rows || []).filter(function (r) { return r.include && r.valid; });
    if (!rows.length) return;
    var now = Date.now();
    var add = rows.map(function (r, i) { return { id: 'c' + now.toString(36) + '_' + i, date: r.form.date, type: r.form.type, category: r.form.category, amountPaise: r.paise, note: r.form.note, source: 'csv', created: now + i }; });
    this.commit(this.state.txs.concat(add), this.state.goal, 'Imported ' + add.length + ' transaction' + (add.length === 1 ? '' : 's') + ' from ' + (this.state.imp.fileName || 'CSV') + '.', { modal: null, screen: 'transactions', imp: { rows: null, fileName: '', error: null } });
  }
  exampleCsv() {
    var t = RV.today(), d = function (n) { return RV.addDays(t, -n); };
    return 'date,type,category,amount,note\n' + [
      [d(6), 'income', 'Pocket money', '500', 'Weekly pocket money'], [d(5), 'expense', 'Food and snacks', '60', 'Vada pav and chai'],
      [d(4), 'expense', 'Books and education', '145', 'Geometry box'], [d(3), 'expense', 'Travel', '40', 'Shared auto'],
      [d(3), 'expense', 'Travel', '40', 'Shared auto'], [d(2), 'expense', 'Subscriptions', '-99', 'Music app'],
      [d(1), 'expense', '', '80', 'Stationery'], [d(0), 'income', 'Rewards', '100', 'Quiz prize']
    ].map(function (r) { return r.join(','); }).join('\n');
  }
  confirmBox(title, body, label, go, danger) { this.openModal('confirm', { confirm: { title: title, body: body, label: label, go: go, danger: danger !== false } }); }

  renderVals() {
    var self = this, S = this.state, today = RV.today();
    if (!this._refs) { this._refs = {}; ['bal', 'inc', 'exp', 'modal', 'toast', 'amount'].forEach(function (k) { self._refs[k] = function (el) { self['el_' + k] = el; }; }); }
    var dark = S.theme === 'dark' || (S.theme === 'system' && S.sysDark);
    var nIn = S.txs.filter(function (t) { return t.type === 'income'; }).length, nOut = S.txs.length - nIn;
    var sorted = RV.sortTx(S.txs), sum = RV.summary(S.txs), gs = RV.goalState(S.goal, sum.balance, today);
    var go = function (scr) { return function () { self.setState({ screen: scr, hoverCat: null }); try { window.scrollTo(0, 0); } catch (e) {} }; };
    var openAdd = function () { self.openModal('tx', { editingId: null, form: emptyForm(RV.today()), formErrors: {} }); };

    // nav
    var navDef = [['overview', 'Overview', 'Overview', IC.overview], ['transactions', 'Transactions', 'Activity', IC.list], ['savings', 'Savings Studio', 'Goals', IC.target], ['insights', 'Insights', 'Insights', IC.insights]];
    var navMain = navDef.map(function (n) { return { label: n[1], icon: n[3], go: go(n[0]), cls: 'navb' + (S.screen === n[0] ? ' on' : ''), cur: S.screen === n[0] ? 'page' : undefined }; });
    var navIdx = navDef.findIndex(function (n) { return n[0] === S.screen; });
    var navUtil = [['capture', 'Capture', IC.upload], ['settings', 'Settings', IC.sliders]].map(function (n) { return { label: n[1], icon: n[2], go: go(n[0]), cls: 'navb' + (S.screen === n[0] ? ' on' : ''), cur: S.screen === n[0] ? 'page' : undefined }; });
    navUtil.push({ label: 'Help', icon: IC.help, go: function () { self.openModal('help'); }, cls: 'navb', cur: undefined });
    var navMobile = navMain.slice(0, 2).map(function (n, i) { return Object.assign({}, n, { short: navDef[i][2], cls: S.screen === navDef[i][0] ? 'on' : '' }); });
    navMobile.push({ label: 'Add transaction', short: 'Add', icon: IC.plus, go: openAdd, cls: 'add', cur: undefined });
    navMain.slice(2).forEach(function (n, i) { navMobile.push(Object.assign({}, n, { short: navDef[i + 2][2], cls: S.screen === navDef[i + 2][0] ? 'on' : '' })); });

    // tx view models
    var vm = function (t) {
      var inc = t.type === 'income';
      return { id: t.id, title: t.note || t.category, category: t.category, dateText: RV.fmtDate(t.date), sample: t.source === 'sample',
        icon: catIcon(t.category), iconCls: 'ci' + (inc ? ' in' : ''), tagCls: 'tag ' + (inc ? 't-ok' : 't-brand'), amtText: RV.inr(inc ? t.amountPaise : -t.amountPaise, { sign: true, paise: true }),
        amtCls: inc ? 'amt-in num' : 'amt-out num', typeText: inc ? 'Money in' : 'Money out', typeIcon: inc ? IC.in : IC.out,
        rowCls: 'row' + (S.newId === t.id ? ' rv-new' : ''), trCls: S.newId === t.id ? 'rv-new' : '',
        aria: (t.note || t.category) + ', ' + (inc ? 'money in ' : 'money out ') + RV.inr(t.amountPaise, { paise: true }) + ', ' + RV.fmtDate(t.date),
        open: function () { self.openModal('detail', { detailId: t.id }); },
        edit: function () { self.openModal('tx', { editingId: t.id, formErrors: {}, form: { type: t.type, amount: (t.amountPaise / 100).toFixed(2).replace(/\.00$/, ''), category: t.category, date: t.date, note: t.note || '' } }); },
        del: function () { self.confirmBox('Delete this transaction?', (t.note || t.category) + ' · ' + RV.inr(t.amountPaise, { paise: true }) + ' on ' + RV.fmtDate(t.date) + '. Your balance, chart, goal and alerts will be recalculated. You can undo straight after.', 'Delete', function () { self.deleteTx(t.id); }); },
        editAria: 'Edit ' + (t.note || t.category), delAria: 'Delete ' + (t.note || t.category) };
    };

    // categories + donut
    var R = 70, C = 2 * Math.PI * R, acc = 0, hot = S.hoverCat;
    var cats = sum.cats.map(function (c) {
      return { name: c.name, color: c.color, amtText: RV.inr(c.paise), pctText: Math.round(c.pct) + '%', pctBar: c.pct.toFixed(1),
        cls: hot === c.name ? 'hot' : '', hover: function () { self.setState({ hoverCat: c.name }); }, go: function () { self.goCategory(c.name); },
        aria: c.name + ': ' + RV.inr(c.paise) + ', ' + Math.round(c.pct) + '% of spending. Show transactions.' };
    });
    var segs = sum.cats.map(function (c) {
      var len = c.pct / 100 * C, gap = sum.cats.length > 1 ? 2.5 : 0, l = Math.max(0.01, len - gap);
      var s = { color: c.color, dash: l.toFixed(2) + ' ' + (C - l).toFixed(2), off: (-acc).toFixed(2), w: hot === c.name ? 24 : 18, op: hot && hot !== c.name ? 0.3 : 1,
        hover: function () { self.setState({ hoverCat: c.name }); }, go: function () { self.goCategory(c.name); } };
      acc += len; return s;
    });
    var hc = sum.cats.find(function (c) { return c.name === hot; });
    var center = hc ? { label: hc.name, amt: RV.inr(hc.paise), sub: Math.round(hc.pct) + '% of spending' } : { label: 'Total spent', amt: RV.inr(sum.expense), sub: sum.cats.length + ' categor' + (sum.cats.length === 1 ? 'y' : 'ies') };
    var chartSummary = 'Spending by category: ' + sum.cats.map(function (c) { return c.name + ' ' + RV.inr(c.paise) + ' (' + Math.round(c.pct) + '%)'; }).join(', ');

    // goal view
    var G = { has: !!S.goal, none: !S.goal };
    if (S.goal) {
      var pct = gs.pct, pctRound = Math.floor(gs.pctRaw);
      G.name = S.goal.name; G.targetText = RV.inr(S.goal.targetPaise); G.dateText = RV.fmtDate(S.goal.targetDate);
      G.pctText = pctRound + '%'; G.pctRound = Math.min(100, pctRound); G.pctBar = pct.toFixed(1);
      G.pctRawNote = gs.pctRaw > 100 ? 'Your balance is ' + Math.round(gs.pctRaw) + '% of the target' : 'of ' + RV.inr(S.goal.targetPaise);
      G.savedText = RV.inr(gs.saved); G.remainingText = RV.inr(gs.remaining);
      G.daysText = gs.days < 0 ? 'Ended ' + (-gs.days) + (gs.days === -1 ? ' day ago' : ' days ago') : gs.days === 0 ? 'Due today' : gs.days + (gs.days === 1 ? ' day' : ' days');
      G.dailyText = gs.state === 'active' ? '₹' + gs.dailyRupees.toLocaleString('en-IN') + ' / day' : gs.state === 'today' ? RV.inr(gs.remaining) + ' today' : gs.state === 'achieved' ? 'Nothing more needed' : '—';
      G.dailyShort = gs.state === 'active' ? '₹' + gs.dailyRupees + '/day' : 'amount';
      G.ariaText = S.goal.name + ': ' + pctRound + '% saved, ' + RV.inr(gs.remaining) + ' remaining, ' + G.daysText;
      G.ticks = [25, 50, 75, 100].map(function (p) { return { at: p, cls: 'track-tick' + (p === 100 ? ' end' : '') + (pct >= p ? ' lit' : '') }; });
      G.dash = pct.toFixed(2) + ' 100';
      G.nodes = [0, 25, 50, 75, 100].map(function (p) { var xy = GPATH(p), lit = pct >= p && (p > 0 || pct > 0), s = p === 100 ? 16 : 12; return { x: xy[0].toFixed(1), ty: (xy[1] + 30).toFixed(1), rx: (xy[0] - s / 2).toFixed(1), ry: (xy[1] - s / 2).toFixed(1), s: s, fill: lit ? (p === 100 ? '#FF952E' : 'var(--brand-fill)') : 'var(--bg)', stroke: p === 100 ? '#FF952E' : (lit ? 'var(--brand-fill)' : 'var(--dim)'), label: p === 0 ? 'START' : p + '%' }; });
      var mk = GPATH(pct); G.mx = mk[0].toFixed(1); G.my = mk[1].toFixed(1); G.showMarker = pct > 0 && pct < 100;
      G.stateMsgShow = gs.state !== 'active' || gs.negative;
      if (gs.state === 'achieved') { G.stateCls = 'banner ok'; G.stateTitle = 'Goal reached'; G.stateMsg = 'Your available balance covers ' + S.goal.name + '. Progress stops at 100%; your full balance of ' + RV.inr(gs.saved) + ' is still shown.'; }
      else if (gs.state === 'expired') { G.stateCls = 'banner amb'; G.stateTitle = 'The target date has passed'; G.stateMsg = 'You reached ' + pctRound + '% by ' + RV.fmtDate(S.goal.targetDate) + '. Edit the goal to choose a new date, or remove it.'; }
      else if (gs.state === 'today') { G.stateCls = 'banner amb'; G.stateTitle = 'Due today'; G.stateMsg = RV.inr(gs.remaining) + ' is still needed today to reach the target.'; }
      else if (gs.negative) { G.stateCls = 'banner bad'; G.stateTitle = 'Balance below zero'; G.stateMsg = 'Progress counts from ₹0 while your balance is negative (' + RV.inr(sum.balance) + ').'; }
    }

    // alerts (data-driven only)
    var alerts = [], wk = RV.weekly(S.txs, today);
    if (sum.cats.length) { var top = sum.cats[0]; alerts.push({ tagCls: 'tag t-brand', kind: 'SPENDING SHARE', text: top.name + ' represent' + (top.name.slice(-1) === 's' ? '' : 's') + ' ' + Math.round(top.pct) + '% of your recorded spending.', basis: RV.inr(top.paise) + ' of ' + RV.inr(sum.expense) }); }
    else alerts.push({ tagCls: 'tag t-brand', kind: 'SPENDING SHARE', text: 'No spending recorded yet, so there are no category shares to compare.', basis: 'Add an expense to see this' });
    if (!S.goal) alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'Set a savings goal with a date to see how much to save each day.', basis: 'Based on your goal and today’s date' });
    else if (gs.state === 'active') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'With ' + gs.days + ' day' + (gs.days === 1 ? '' : 's') + ' remaining, reaching your goal requires another ₹' + gs.dailyRupees.toLocaleString('en-IN') + ' per day.', basis: RV.inr(gs.remaining) + ' ÷ ' + gs.days + ' days, rounded up' });
    else if (gs.state === 'today') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'Your goal is due today and needs ' + RV.inr(gs.remaining) + ' more.', basis: 'Target date ' + RV.fmtDate(S.goal.targetDate) });
    else if (gs.state === 'expired') alerts.push({ tagCls: 'tag t-amb', kind: 'DAILY TARGET', text: 'Your goal date passed ' + (-gs.days) + ' day' + (gs.days === -1 ? '' : 's') + ' ago, ' + RV.inr(gs.remaining) + ' short.', basis: 'Edit the goal to set a new date' });
    else alerts.push({ tagCls: 'tag t-ok', kind: 'GOAL REACHED', text: 'You’ve reached your goal ' + (gs.days > 0 ? gs.days + ' day' + (gs.days === 1 ? '' : 's') + ' early.' : 'on time.'), basis: RV.inr(gs.saved) + ' ≥ ' + RV.inr(S.goal.targetPaise) });
    if (wk.prev > 0 && wk.cur > 0) alerts.push({ tagCls: 'tag t-brand', kind: 'THIS WEEK', text: 'You spent ' + RV.inr(wk.cur) + ' in the last 7 days, ' + Math.abs(Math.round(wk.change)) + '% ' + (wk.change >= 0 ? 'more' : 'less') + ' than the 7 days before.', basis: RV.fmtDate(wk.curStart, false) + '–' + RV.fmtDate(wk.curEnd, false) + ' vs ' + RV.fmtDate(wk.prevStart, false) + '–' + RV.fmtDate(wk.prevEnd, false) });
    if (sum.balance < 0) alerts.unshift({ tagCls: 'tag t-bad', kind: 'BALANCE', text: 'Your recorded spending is ' + RV.inr(-sum.balance) + ' more than your recorded income.', basis: RV.inr(sum.income) + ' − ' + RV.inr(sum.expense) });

    // filters
    var F = S.filters, rows = RV.filterTx(sorted, F, today), active = !!(F.q || F.type !== 'all' || F.category !== 'all' || F.range !== 'all');
    var chips = [];
    if (F.q) chips.push({ label: '“' + F.q + '”', aria: 'Remove search', clear: function () { self.setFilter({ q: '' }); } });
    if (F.type !== 'all') chips.push({ label: F.type === 'income' ? 'Money in' : 'Money out', aria: 'Remove type filter', clear: function () { self.setFilter({ type: 'all' }); } });
    if (F.category !== 'all') chips.push({ label: F.category, aria: 'Remove category filter', clear: function () { self.setFilter({ category: 'all' }); } });
    if (F.range !== 'all') chips.push({ label: { today: 'Today', '7d': 'Last 7 days', month: 'This month', custom: 'Custom: ' + (F.from ? RV.fmtDate(F.from, false) : 'start') + ' – ' + (F.to ? RV.fmtDate(F.to, false) : 'today') }[F.range], aria: 'Remove date filter', clear: function () { self.setFilter({ range: 'all', from: '', to: '' }); } });
    var fNone = S.txs.length > 0 && rows.length === 0;
    var FV = { q: F.q, category: F.category, range: F.range, from: F.from, to: F.to, custom: F.range === 'custom', tAll: F.type === 'all', tIn: F.type === 'income', tOut: F.type === 'expense',
      chips: chips, active: active, types: [['all', 'All'], ['income', 'Money in'], ['expense', 'Money out']].map(function (x) { return { label: x[1], pressed: F.type === x[0] ? 'true' : 'false', pick: function () { self.setFilter({ type: x[0] }); } }; }), none: fNone, some: rows.length > 0,
      countText: active ? 'Showing ' + rows.length + ' of ' + S.txs.length + ' records' : S.txs.length + ' record' + (S.txs.length === 1 ? '' : 's') + ', newest first',
      noneTitle: F.q && chips.length === 1 ? 'Nothing matches “' + F.q + '”' : 'No records match these filters',
      noneMsg: F.q && chips.length === 1 ? 'Try a different word, such as a category name or part of a note.' : 'Try widening the date range or removing a filter.' };
    if (F.range === 'custom' && F.from && F.to && F.from > F.to) { FV.noneTitle = 'The start date is after the end date'; FV.noneMsg = 'Swap the From and To dates.'; }

    // savings sim
    var sim = S.sim, simDays = sim.days != null ? sim.days : (gs.days > 0 ? Math.min(120, gs.days) : 30);
    var SM = {};
    if (S.goal) {
      var perDay = (sim.daily + sim.cut) * 100, proj = gs.saved + perDay * simDays, tgt = S.goal.targetPaise, scale = Math.max(tgt, proj) * 1.05;
      var gap = proj - tgt;
      SM = { daily: sim.daily, cut: sim.cut, days: simDays, dailyText: '₹' + sim.daily, cutText: '₹' + sim.cut, daysText: simDays + (simDays === 1 ? ' day' : ' days'),
        projText: RV.inr(proj), curW: (gs.saved / scale * 100).toFixed(1), addW: (perDay * simDays / scale * 100).toFixed(1), tgtX: (tgt / scale * 100).toFixed(1),
        gapLabel: gap >= 0 ? 'Projected surplus' : 'Projected shortfall', gapText: RV.inr(Math.abs(gap)), gapCls: 'num ' + (gap >= 0 ? 'st-ok' : 'st-dup'),
        reachText: gs.remaining === 0 ? 'Already reached' : perDay > 0 ? Math.ceil(gs.remaining / perDay) + ' days' : 'Never, at ₹0 a day' };
    }

    // insights
    var topC = sum.cats[0];
    var INS = {
      shareLead: topC ? topC.name + ' account' + (topC.name.slice(-1) === 's' ? '' : 's') + ' for ' + Math.round(topC.pct) + '% of your recorded expenses.' : 'No expenses recorded yet. Once you add some, this shows where your money goes.',
      shareCalc: topC ? RV.inr(topC.paise, { paise: true }) + ' ÷ ' + RV.inr(sum.expense, { paise: true }) + ' × 100 = ' + topC.pct.toFixed(1) + '%' : '',
      topName: topC ? topC.name.toLowerCase() : '', shareGo: function () { if (topC) self.goCategory(topC.name); },
      goalLead: !S.goal ? 'No savings goal yet. Set one to see what’s left to save.' : gs.remaining === 0 ? 'Your available balance already covers ' + S.goal.name + '.' : 'Your savings goal needs another ' + RV.inr(gs.remaining) + '.',
      goalCalc: S.goal ? RV.inr(S.goal.targetPaise) + ' target − ' + RV.inr(gs.saved) + ' available = ' + RV.inr(gs.remaining) + (sum.balance < 0 ? ' (balance below zero counts as ₹0)' : '') : '',
      dailyCalcShow: gs.state === 'active',
      dailyLead: !S.goal ? 'Set a goal with a target date to see a daily amount.' : gs.state === 'active' ? 'Saving ₹' + gs.dailyRupees.toLocaleString('en-IN') + ' per day for the next ' + gs.days + ' day' + (gs.days === 1 ? '' : 's') + ' would reach your target, assuming no additional spending.' : gs.state === 'today' ? 'The target date is today: ' + RV.inr(gs.remaining) + ' is still needed.' : gs.state === 'expired' ? 'The target date has passed, so there is no daily amount. Choose a new date in Savings Studio.' : 'Goal reached. No daily saving needed.',
      dailyCalc: gs.state === 'active' ? RV.inr(gs.remaining, { paise: true }) + ' ÷ ' + gs.days + ' days = ' + RV.inr(gs.dailyPaise, { paise: true }) + ' → ₹' + gs.dailyRupees + ' per day' : '',
      curRange: RV.fmtDate(wk.curStart, false) + '–' + RV.fmtDate(wk.curEnd, false), prevRange: RV.fmtDate(wk.prevStart, false) + '–' + RV.fmtDate(wk.prevEnd, false),
      curText: RV.inr(wk.cur), prevText: RV.inr(wk.prev),
      weekLead: wk.prev === 0 && wk.cur === 0 ? 'No spending recorded in either of the last two weeks.' : wk.prev === 0 ? 'You spent ' + RV.inr(wk.cur) + ' this week. There’s no spending recorded the week before, so there’s no percentage to compare.' : 'You spent ' + RV.inr(wk.cur) + ' this week, ' + Math.abs(Math.round(wk.change)) + '% ' + (wk.change >= 0 ? 'more' : 'less') + ' than the week before.',
      weekCalc: wk.prev > 0 ? '(' + RV.inr(wk.cur) + ' − ' + RV.inr(wk.prev) + ') ÷ ' + RV.inr(wk.prev) + ' × 100 = ' + wk.change.toFixed(1) + '%' : 'Previous period total is ₹0, so a percentage change is not calculated.'
    };

    // detail
    var dtx = S.detailId && S.txs.find(function (t) { return t.id === S.detailId; }), DT = {};
    if (dtx) { var d = vm(dtx); DT = Object.assign(d, { sourceText: { manual: 'Added by hand', csv: 'Imported from CSV', sample: 'Fictional sample data', ocr: 'Receipt capture' }[dtx.source] || 'Added by hand' }); }

    // form
    var fm = S.form, fe = S.formErrors, fcats = fm.type === 'income' ? RV.INCOME_CATS : RV.EXPENSE_CATS;
    var errKeys = Object.keys(fe);
    var FM = { amount: fm.amount, date: fm.date, note: fm.note, isIn: fm.type === 'income', isOut: fm.type === 'expense', e: fe,
      hasErrors: errKeys.length > 1, errSummary: 'Please fix ' + errKeys.length + ' fields below before saving.',
      amtCls: 'fld' + (fe.amount ? ' bad' : ''), dateCls: 'fld' + (fe.date ? ' bad' : ''), catCls: 'fld' + (fe.category ? ' bad' : ''), amtInvalid: fe.amount ? 'true' : 'false', dateInvalid: fe.date ? 'true' : 'false',
      catOpts: fcats.map(function (c) { return { name: c, on: fm.category === c, icon: catIcon(c) }; }) };
    var setForm = function (patch, key) { var e = Object.assign({}, self.state.formErrors); delete e[key]; self.setState({ form: Object.assign({}, self.state.form, patch), formErrors: e }); };

    // goal form
    var gf = S.goalForm, ge = S.goalErrors;
    var GF = { name: gf.name || '', target: gf.target || '', date: gf.date || '', e: ge, nameCls: 'fld' + (ge.name ? ' bad' : ''), amtCls: 'fld' + (ge.target ? ' bad' : ''), dateCls: 'fld' + (ge.date ? ' bad' : '') };
    var setGF = function (patch, key) { var e = Object.assign({}, self.state.goalErrors); delete e[key]; self.setState({ goalForm: Object.assign({}, self.state.goalForm, patch), goalErrors: e }); };

    // import view
    var imp = S.imp, irows = imp.rows || [];
    var nOk = irows.filter(function (r) { return r.include && r.valid; }).length, nBad = irows.filter(function (r) { return !r.valid; }).length, nDup = irows.filter(function (r) { return r.dup; }).length;
    var IM = { idle: !imp.rows && !imp.error, nRows: irows.length, nOk: nOk, nBad: nBad, nDup: nDup,
      noRows: !imp.rows, hasRows: !!imp.rows, error: imp.error, errorTitle: imp.errorTitle, fileName: imp.fileName,
      summary: irows.length + ' rows read · ' + nOk + ' selected · ' + nBad + ' need attention · ' + nDup + ' possible duplicates',
      nothing: nOk === 0, btn: nOk ? 'Import ' + nOk + ' transaction' + (nOk === 1 ? '' : 's') : 'Nothing selected to import',
      rows: irows.map(function (r, i) {
        var errs = Object.keys(r.errors).map(function (k) { return r.errors[k]; });
        return { include: !!r.include, cantUse: !r.valid, date: r.form.date, type: r.form.type, category: r.form.category, amount: r.form.amount, note: r.form.note,
          isIn: r.form.type === 'income', isOut: r.form.type === 'expense', noType: !r.form.type,
          status: !r.valid ? 'Needs a fix' : r.dup ? 'Possible duplicate' : 'Ready', stCls: !r.valid ? 'bad-t' : r.dup ? 'dup-t' : 'ok-t',
          detail: !r.valid ? 'Line ' + r.line + ': ' + errs[0] : r.dup ? r.dup + '. Tick to import anyway.' : 'Line ' + r.line,
          useAria: 'Import line ' + r.line,
          toggle: function (e) { self.revalidateRow(i, { include: e.target.checked }); },
          setDate: function (e) { self.revalidateRow(i, { date: e.target.value.trim() }); }, setType: function (e) { self.revalidateRow(i, { type: e.target.value }); },
          setCat: function (e) { self.revalidateRow(i, { category: e.target.value }); }, setAmt: function (e) { self.revalidateRow(i, { amount: e.target.value }); },
          setNote: function (e) { self.revalidateRow(i, { note: e.target.value }); } };
      }) };

    var toast = S.toast;
    var sampleN = S.txs.filter(function (t) { return t.source === 'sample'; }).length;
    var cf = S.confirm || {};
    var m = S.modal;
    var dataUri = function (mime, s) { return 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(s); };

    return {
      refs: this._refs, ic: IC, todayS: today, todayText: RV.fmtDate(today),
      rootCls: 'rv' + (dark ? ' dark' : ''), sideCls: 'rv-side' + (S.collapsed ? ' collapsed' : ''),
      navMain: navMain, navMobile: navMobile, navUtil: navUtil, navY: Math.max(0, navIdx) * 44, navOp: navIdx >= 0 ? 1 : 0,
      scr: { overview: S.screen === 'overview', transactions: S.screen === 'transactions', savings: S.screen === 'savings', insights: S.screen === 'insights', settings: S.screen === 'settings', capture: S.screen === 'capture' },
      goSettings: go('settings'), goSavings: go('savings'), goInsights: go('insights'),
      goTxAll: function () { self.setState({ screen: 'transactions', filters: { q: '', type: 'all', category: 'all', range: 'all', from: '', to: '' } }); },
      openAdd: openAdd, goCapture: go('capture'),
      openHelp: function () { self.openModal('help'); },
      openGoalNew: function () { self.openModal('goal', { goalErrors: {}, goalForm: { name: '', target: '', date: RV.addDays(RV.today(), 30), editing: false } }); },
      openGoalEdit: function () { var g = self.state.goal; self.openModal('goal', { goalErrors: {}, goalForm: { name: g.name, target: String(g.targetPaise / 100), date: g.targetDate, editing: true } }); },
      askRemoveGoal: function () { self.confirmBox('Remove this savings goal?', 'Your transactions stay exactly as they are. Only the goal is removed.', 'Remove goal', function () { self.commit(self.state.txs, null, 'Goal removed.', { modal: null }); }); },
      loadSample: function () {
        if (self.state.txs.length && !self.state.txs.every(function (t) { return t.source === 'sample'; })) self.confirmBox('Add sample records to your own?', 'You have ' + self.state.txs.length + ' saved records. 13 fictional sample records will be added alongside them and clearly labelled SAMPLE. Nothing of yours is deleted, and you can remove the samples later in Settings.', 'Add sample records', function () { self.loadSample(); }, false);
        else if (sampleN) self.setState({ toast: { id: Date.now(), msg: 'Sample data is already loaded.', kind: 'ok' }, modal: null });
        else self.loadSample();
      },
      askResetSample: function () { self.confirmBox('Remove sample records?', sampleN + ' records labelled SAMPLE will be removed. Records you added yourself are kept.', 'Remove samples', function () { var g = self.state.goal && self.state.goal.name === 'Wireless headphones' ? null : self.state.goal; self.commit(self.state.txs.filter(function (t) { return t.source !== 'sample'; }), g, 'Sample records removed.', { modal: null }); }); },
      askDeleteAll: function () { self.confirmBox('Delete all data?', 'This permanently removes all ' + self.state.txs.length + ' records and your goal from this browser. It can’t be undone. Download a backup first if you might want them later.', 'Delete everything', function () { self.commit([], null, 'All data deleted from this browser.', { modal: null }); }); },
      askStartFresh: function () { self.confirmBox('Start fresh?', 'The unreadable saved data will be replaced with an empty ledger. Download it first if you want to keep a copy.', 'Start fresh', function () { self.commit([], null, 'Started a fresh ledger.', { modal: null, corrupt: null }); }); },
      hasSample: sampleN > 0, noSample: sampleN === 0, sampleCountText: sampleN ? sampleN + ' sample records loaded.' : 'No sample records loaded.',
      toggleTheme: function () { var next = dark ? 'light' : 'dark'; try { localStorage.setItem(RV_THEME, next); } catch (e) {} self.setState({ theme: next }); },
      setTheme: function (e) { var v = e.target.value; try { localStorage.setItem(RV_THEME, v); } catch (er) {} self.setState({ theme: v }); },
      th: { light: S.theme === 'light', dark: S.theme === 'dark', system: S.theme === 'system' },
      themeIcon: dark ? IC.sun : IC.moon, themeBtnLabel: dark ? 'Switch to light theme' : 'Switch to dark theme',
      toggleCollapse: function () { self.setState({ collapsed: !self.state.collapsed }); }, collapseLabel: S.collapsed ? 'Expand sidebar' : 'Collapse sidebar', collapseIcon: S.collapsed ? IC.expand : IC.collapse,
      noStorage: !S.storageOK, corrupt: !!S.corrupt, corruptHref: S.corrupt ? dataUri('text/plain', S.corrupt) : '#',
      corruptMsg: 'The records saved in this browser are damaged or not in RUVIA’s format, so they weren’t loaded. Nothing has been deleted yet.',
      // overview
      balText: RV.inr(sum.balance), incText: RV.inr(sum.income), expText: RV.inr(sum.expense), balNeg: sum.balance < 0,
      balCls: 'num' + (sum.balance < 0 ? ' neg' : ''), incCount: nIn + ' money-in entr' + (nIn === 1 ? 'y' : 'ies'), expCount: nOut + ' money-out entr' + (nOut === 1 ? 'y' : 'ies'), balDash: (S.goal ? gs.pct : 0).toFixed(1) + ' 100',
      g: G, cats: cats, segs: segs, center: center, chartSummary: chartSummary, hasExpenses: sum.expense > 0, noExpenses: sum.expense === 0,
      unhover: function () { self.setState({ hoverCat: null }); }, alerts: alerts,
      recent: sorted.slice(0, 5).map(vm), hasTx: S.txs.length > 0, noTx: S.txs.length === 0,
      // transactions
      f: FV, rows: rows.map(vm), clearFilters: function () { self.setState({ filters: { q: '', type: 'all', category: 'all', range: 'all', from: '', to: '' } }); },
      fq: function (e) { self.setFilter({ q: e.target.value }); }, ftype: function (e) { self.setFilter({ type: e.target.value }); },
      fcat: function (e) { self.setFilter({ category: e.target.value }); }, frange: function (e) { self.setFilter({ range: e.target.value }); },
      ffrom: function (e) { self.setFilter({ from: e.target.value }); }, fto: function (e) { self.setFilter({ to: e.target.value }); },
      // savings
      sim: SM,
      simDaily: function (e) { self.setState({ sim: Object.assign({}, self.state.sim, { daily: +e.target.value }) }); },
      simCut: function (e) { self.setState({ sim: Object.assign({}, self.state.sim, { cut: +e.target.value }) }); },
      simDays: function (e) { self.setState({ sim: Object.assign({}, self.state.sim, { days: +e.target.value }) }); },
      simUseRequired: function () { if (gs.state === 'active') self.setState({ sim: { daily: Math.min(500, gs.dailyRupees), cut: 0, days: Math.min(120, gs.days) } }); },
      simReset: function () { self.setState({ sim: { daily: 80, cut: 0, days: null } }); },
      ins: INS,
      // settings
      csvHref: dataUri('text/csv', RV.toCSV(S.txs)), backupHref: dataUri('application/json', JSON.stringify({ app: 'RUVIA', version: 1, exportedAt: new Date().toISOString(), transactions: S.txs, goal: S.goal }, null, 2)),
      exampleHref: dataUri('text/csv', this.exampleCsv()), restoreMsg: S.restoreMsg,
      restoreFile: function (e) {
        var file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
        self.readFile(file, function (err, text) {
          var obj = null; try { obj = JSON.parse(text); } catch (x) {}
          var v = obj ? RV.validateBackup(obj) : { error: 'This file isn’t valid JSON.' };
          if (err || v.error) { self.setState({ restoreMsg: 'Restore failed: ' + (v.error || 'the file couldn’t be read.') + ' Nothing was changed.' }); return; }
          self.confirmBox('Restore this backup?', 'Your current ' + self.state.txs.length + ' records will be replaced by ' + v.txs.length + ' records from “' + file.name + '”' + (v.bad ? ' (' + v.bad + ' invalid records will be skipped)' : '') + '.', 'Replace and restore', function () { self.commit(v.txs, v.goal, 'Backup restored: ' + v.txs.length + ' records.', { modal: null, restoreMsg: 'Last restore: ' + file.name }); });
        });
      },
      // modals
      m: { dlg: m === 'tx' || m === 'confirm' || m === 'goal' || m === 'help', tx: m === 'tx', detail: m === 'detail' && !!dtx, confirm: m === 'confirm', goal: m === 'goal', help: m === 'help', txTitle: S.editingId ? 'Edit transaction' : 'Add transaction', txSave: S.editingId ? 'Save changes' : 'Save transaction',
        goalTitle: gf.editing ? 'Edit savings goal' : 'New savings goal' },
      closeModal: function () { self.setState({ modal: null, formErrors: {}, goalErrors: {} }); },
      ovlClick: function () { self.setState({ modal: null, formErrors: {}, goalErrors: {} }); }, stop: function (e) { e.stopPropagation(); },
      mdlKey: function (e) {
        if (e.key === 'Escape') { e.stopPropagation(); self.setState({ modal: null, formErrors: {}, goalErrors: {} }); return; }
        if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); if (self.state.modal === 'tx') self.saveTx(e); else if (self.state.modal === 'goal') self.saveGoal(e); return; }
        if (e.key === 'Tab' && self.el_modal) {
          var f = Array.prototype.filter.call(self.el_modal.querySelectorAll('button,input,select,a[href],textarea,summary'), function (x) { return !x.disabled && x.offsetParent !== null; });
          if (!f.length) return; var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      },
      fm: FM, saveTx: function (e) { self.saveTx(e); },
      fmType: function (e) { var t = e.target.value; setForm({ type: t, category: (t === 'income' ? RV.INCOME_CATS : RV.EXPENSE_CATS).indexOf(self.state.form.category) >= 0 ? self.state.form.category : '' }, 'type'); },
      fmAmount: function (e) { setForm({ amount: e.target.value }, 'amount'); }, fmCat: function (e) { setForm({ category: e.target.value }, 'category'); },
      fmDate: function (e) { setForm({ date: e.target.value }, 'date'); }, fmNote: function (e) { setForm({ note: e.target.value }, 'note'); },
      dt: DT, cf: { title: cf.title, body: cf.body, label: cf.label, go: cf.go, btnCls: 'btn' + (cf.danger ? ' bad' : '') },
      gf: GF, saveGoal: function (e) { self.saveGoal(e); },
      gfName: function (e) { setGF({ name: e.target.value }, 'name'); }, gfTarget: function (e) { setGF({ target: e.target.value }, 'target'); }, gfDate: function (e) { setGF({ date: e.target.value }, 'date'); },
      im: IM,
      imReset: function () { self.setImport(null, { fileName: '', error: null }); },
      imSample: function () { var p = RV.importPreview(self.exampleCsv(), self.state.txs, RV.today()); self.setImport(p.rows, { fileName: 'Sample statement (fictional)', error: null }); },
      imFile: function (e) {
        var file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
        if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) { self.setImport(null, { error: '“' + file.name + '” isn’t a CSV file. Choose a .csv file, or download the example to see the format.', errorTitle: 'Unsupported file' }); return; }
        if (file.size > 1024 * 1024) { self.setImport(null, { error: 'This file is larger than 1 MB. Split it into smaller files.', errorTitle: 'File too large' }); return; }
        self.readFile(file, function (err, text) {
          if (err) { self.setImport(null, { error: 'The file couldn’t be read. Try choosing it again.', errorTitle: 'Read failed' }); return; }
          var p = RV.importPreview(text, self.state.txs, RV.today());
          if (p.error) self.setImport(null, { error: p.message, errorTitle: p.error === 'empty' ? 'Empty file' : 'Invalid CSV structure' });
          else self.setImport(p.rows, { fileName: file.name, error: null });
        });
      },
      imConfirm: function () { self.importConfirm(); },
      toast: toast ? { show: true, msg: toast.msg, cls: 'toast' + (toast.kind === 'warn' ? ' warn' : ''), undo: toast.undo || null } : { show: false },
      hideToast: function () { self.setState({ toast: null }); }
    };
  }
}
