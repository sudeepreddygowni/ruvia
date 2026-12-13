var THEME_KEY = 'ruvia.theme';
function inr(r) { var s = String(Math.round(Math.abs(r))), l = s.slice(-3), rest = s.slice(0, -3); if (rest) l = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + l; return (r < 0 ? '−' : '') + '₹' + l; }
// Lightfall settings, from the art direction brief, checked against real WebGL2 renders.
var LF_DARK = { colors: ['#FFFFFF', '#B49AF8'], backgroundColor: '#5825D1', speed: 0.24, streakCount: 2, streakWidth: 0.65, streakLength: 1.25, density: 0.55, glow: 0.8, twinkle: 0.12, backgroundGlow: 0.07, headGlow: 0.55, depth: 0.65, bloom: 0.25, zoom: 3, opacity: 0.85, mouseInteraction: true, mouseStrength: 0.25, mouseRadius: 0.4, mouseDampening: 0.2, lens: 0.35, holdToWarp: false, intro: true, fade: 0.15, lightMode: false };
var LF_LIGHT = { colors: ['#5825D1'], backgroundColor: '#FFFFFF', speed: 0.22, streakCount: 2, streakWidth: 0.65, streakLength: 1.25, density: 0.5, glow: 0.55, twinkle: 0.1, backgroundGlow: 0, headGlow: 0.3, depth: 0.65, bloom: 0.1, zoom: 3, opacity: 0.55, mouseInteraction: true, mouseStrength: 0.2, mouseRadius: 0.4, mouseDampening: 0.2, lens: 0.3, holdToWarp: false, intro: true, fade: 0.2, lightMode: true };
var PB_WEEK = [[60, 0, 40], [80, 0, 40], [40, 150, 0], [90, 0, 40], [60, 0, 80], [120, 200, 60], [70, 0, 0]];
var PB_COL = ['#5825D1', '#FF952E', '#2C8C99'];
var CAT_COL = { 'Food and snacks': '#5825D1', 'Entertainment': '#FF952E', 'Travel': '#2C8C99' };
var MF = 'Pocket money arrives. A snack here, a bus fare there, a game top-up at night. By the end of the week, the money is gone and nobody can say where.';
var SEED = [{ label: 'Game top-up', amt: -150, cat: 'Entertainment' }, { label: 'Bus fare', amt: -60, cat: 'Travel' }, { label: 'Snacks after class', amt: -100, cat: 'Food and snacks' }, { label: 'Pocket money', amt: 500, cat: 'Income' }];
var STEPS = [['01', 'Record.', 'Add what comes in and what goes out. Amount, category, done.', 'RECORD'], ['02', 'Understand.', 'See which categories take the biggest share, with the maths shown.', 'UNDERSTAND'], ['03', 'Save.', 'Set a target and a date. RUVIA works out the amount for each day.', 'SAVE']];

class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { theme: 'system', sysDark: true, menu: false, step: 0, auto: false, autoUsed: false, paused: false, demo: SEED.slice(), days: 0, sv: { cur: 2450, tgt: 5000, days: 25 }, lfFail: false };
  }
  componentDidMount() {
    var self = this;
    var theme = 'system';
    try { theme = localStorage.getItem(THEME_KEY) || 'system'; } catch (e) {}
    var sysDark = true;
    try { this.mq = window.matchMedia('(prefers-color-scheme: dark)'); sysDark = this.mq.matches; this.mqH = function (e) { self.setState({ sysDark: e.matches }); }; this.mq.addEventListener('change', this.mqH); } catch (e) {}
    this.reduced = false; try { this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    this.storageH = function (e) { if (e.key === THEME_KEY) self.setState({ theme: e.newValue || 'system' }); };
    window.addEventListener('storage', this.storageH);
    var dark = theme === 'dark' || (theme === 'system' && sysDark);
    // Lightfall: one WebGL2 background for the whole page, mounted once; theme changes update it in place.
    var mountLF = function () {
      try { return (self.el_lf && self.el_lfCanvas) ? LF.mount(self.el_lf, self.el_lfCanvas, self.lfOptions(dark), function () { if (self.lf) self.lf.destroy(); self.lf = mountLF(); }) : null; } catch (e) { return null; }
    };
    this.lf = mountLF();
    this.setState({ theme: theme, sysDark: sysDark, lfFail: !this.lf, days: this.reduced ? 7 : 0 });
    this.scrollH = function () { if (self.sq) return; self.sq = requestAnimationFrame(function () { self.sq = 0; self.onScroll(); }); };
    window.addEventListener('scroll', this.scrollH, { passive: true });
    if (!this.reduced && this.el_mf) Array.prototype.forEach.call(this.el_mf.querySelectorAll('.w'), function (w) { w.style.opacity = '.16'; });
    if ('IntersectionObserver' in window && this.el_how) {
      this.howIO = new IntersectionObserver(function (en) { if (en[0].isIntersecting && !self.state.autoUsed) { self.setState({ auto: true, autoUsed: true }); self.howIO.disconnect(); } }, { threshold: 0.35 });
      this.howIO.observe(this.el_how);
    }
    this.onScroll();
    this.intro();
    this._ps = this.state;
  }
  componentWillUnmount() {
    window.removeEventListener('scroll', this.scrollH); window.removeEventListener('storage', this.storageH);
    try { this.mq.removeEventListener('change', this.mqH); } catch (e) {}
    if (this.howIO) this.howIO.disconnect();
    if (this.lf) this.lf.destroy();
    if (this.gctx) this.gctx.revert();
  }
  componentDidUpdate() {
    var ps = this._ps || this.state; this._ps = this.state;
    var d = this.isDark(this.state);
    if (this.lf && d !== this.isDark(ps)) this.lf.update(this.lfOptions(d)); // no intro replay
  }
  isDark(s) { return s.theme === 'dark' || (s.theme === 'system' && s.sysDark); }
  lfOptions(dark) { var o = Object.assign({}, dark ? LF_DARK : LF_LIGHT); o.dpr = window.innerWidth < 760 ? 1 : 1.5; return o; }
  // One restrained entrance, run once on load. Content is never held back for the background.
  intro() {
    var g = window.gsap, self = this; if (!g || this.reduced) return;
    this.gctx = g.context(function () {
      if (self.el_nav) g.from(self.el_nav, { y: -12, opacity: 0, duration: .6, ease: 'power2.out' });
      if (self.el_h1) g.from(self.el_h1.querySelectorAll('.in'), { yPercent: 108, duration: 1.05, ease: 'power4.out', stagger: .11, delay: .12 });
      if (self.el_sub) g.from(self.el_sub, { y: 14, opacity: 0, duration: .8, ease: 'power2.out', delay: .5 });
      if (self.el_act) g.from(self.el_act, { y: 14, opacity: 0, duration: .8, ease: 'power2.out', delay: .65 });
    });
  }
  // Reconciler manifesto scrub, plus the week filling in as you read.
  onScroll() {
    var mf = this.el_mf, vh = window.innerHeight;
    if (mf && !this.reduced) {
      var r = mf.getBoundingClientRect(), p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (vh * .55 + r.height)));
      var ws = mf.querySelectorAll('.w'), n = ws.length;
      Array.prototype.forEach.call(ws, function (w, i) { var t = (p * 1.15 * n - i) / 4; w.style.opacity = (.16 + .84 * Math.min(1, Math.max(0, t))).toFixed(2); });
    }
    if (this.el_wk && !this.reduced) {
      var wr = this.el_wk.getBoundingClientRect(), q = Math.min(1, Math.max(0, (vh * .95 - wr.top) / (vh * .5)));
      var days = Math.min(7, Math.ceil(q * 7));
      if (days !== this.state.days) this.setState({ days: days });
    }
  }
  renderVals() {
    var self = this, S = this.state, dark = this.isDark(S);
    if (!this._refs) { this._refs = {}; ['nav', 'lf', 'lfCanvas', 'h1', 'sub', 'act', 'mf', 'wk', 'how'].forEach(function (k) { self._refs[k] = function (el) { self['el_' + k] = el; }; }); }
    // C: the week
    var total = 0, food = 0;
    var days = PB_WEEK.map(function (d, i) { var on = i < S.days; if (on) { d.forEach(function (v) { total += v; }); food += d[0]; } return { cls: 'day' + (on ? '' : ' off'), parts: d.map(function (v, j) { return { h: Math.round(v * 0.36), c: PB_COL[j] }; }).filter(function (p) { return p.h > 0; }) }; });
    var pb = { days: days, totalText: inr(total), caption: S.days >= 7 ? 'One week. Food alone: ' + inr(food) + '.' : 'Spent so far this week', aria: 'Fictional spending over ' + S.days + ' of 7 days, total ' + inr(total) };
    // D: interactive demo (every entry counts; the list shows the latest 6)
    var stop = function () { if (self.state.auto) self.setState({ auto: false }); };
    var add = function (label, amt, cat) { return function () { self.setState({ auto: false, demo: [{ label: label, amt: amt, cat: cat }].concat(self.state.demo) }); }; };
    var inc = 0, out = 0, cats = {};
    S.demo.forEach(function (d) { if (d.amt > 0) inc += d.amt; else { out -= d.amt; cats[d.cat] = (cats[d.cat] || 0) - d.amt; } });
    var bal = inc - out, pct = Math.max(0, Math.min(100, Math.floor(Math.max(0, bal) / 1000 * 100))), rem = Math.max(0, 1000 - Math.max(0, bal));
    var catList = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
    var top = catList[0];
    var dm = {
      acts: [['Pocket money', 500, 'Income'], ['Snacks after class', -100, 'Food and snacks'], ['Bus fare', -60, 'Travel'], ['Game top-up', -150, 'Entertainment']].map(function (a) { return { label: a[0], amt: (a[1] > 0 ? '+' : '−') + inr(Math.abs(a[1])).replace('−', ''), color: a[1] > 0 ? 'var(--inc)' : 'var(--ink)', go: add(a[0], a[1], a[2]) }; }),
      rows: S.demo.slice(0, 6).map(function (d) { return { label: d.label, amt: (d.amt > 0 ? '+' : '−') + inr(Math.abs(d.amt)).replace('−', ''), color: d.amt > 0 ? 'var(--inc)' : 'var(--ink)' }; }),
      empty: !S.demo.length, more: S.demo.length > 6, moreText: (S.demo.length - 6) + ' earlier entr' + (S.demo.length - 6 === 1 ? 'y' : 'ies') + ' not listed, still counted',
      countText: 'FICTIONAL · NOT SAVED',
      balText: inr(bal), inText: inr(inc), outText: inr(out), pct: pct, pctText: pct + '%', endCls: rem === 0 ? 'on' : '',
      noSpend: out === 0, hasSpend: out > 0,
      cats: catList.map(function (c) { return { name: c, pct: (cats[c] / out * 100).toFixed(1), pctText: Math.round(cats[c] / out * 100) + '%', color: CAT_COL[c] || '#9A93A8' }; }),
      shareCalc: top ? top + ': ' + inr(cats[top]) + ' ÷ ' + inr(out) + ' × 100 = ' + Math.round(cats[top] / out * 100) + '%' : '',
      insight: rem === 0 ? 'Goal reached. Progress stops at 100%.' : '(' + inr(1000) + ' − ' + inr(Math.max(0, bal)) + ') ÷ 20 days = ' + inr(Math.ceil(rem / 20)) + ' a day, rounded up'
    };
    var steps = STEPS.map(function (s, i) { return { n: s[0], title: s[1], text: s[2], sel: S.step === i ? 'true' : 'false', pick: function () { self.setState({ step: i, auto: false }); } }; });
    // E: savings sliders
    var sv = S.sv, remain = Math.max(0, sv.tgt - sv.cur), daily = Math.ceil(remain / sv.days);
    var SV = { cur: sv.cur, tgt: sv.tgt, days: sv.days, curText: inr(sv.cur), tgtText: inr(sv.tgt), daysText: sv.days + (sv.days === 1 ? ' day' : ' days'),
      dailyText: remain === 0 ? 'Done' : inr(daily), pct: Math.min(100, sv.cur / sv.tgt * 100).toFixed(1), endCls: remain === 0 ? 'on' : '',
      formula: remain === 0 ? 'Saved ≥ target. Nothing more needed.' : '(' + inr(sv.tgt) + ' − ' + inr(sv.cur) + ') ÷ ' + sv.days + ' days = ' + inr(daily) + ', rounded up' };
    var setSV = function (k) { return function (e) { var o = Object.assign({}, self.state.sv); o[k] = +e.target.value; self.setState({ sv: o }); }; };
    return {
      refs: this._refs, rootCls: 'rx' + (dark ? ' dark' : ''), isDark: dark, isLight: !dark,
      lfCls: 'hero-lf' + (S.lfFail ? ' fb' : ''),
      themeLabel: dark ? 'Switch to light theme' : 'Switch to dark theme',
      themeIcon: dark ? 'M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5' : 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
      toggleTheme: function () { var n = dark ? 'light' : 'dark'; try { localStorage.setItem(THEME_KEY, n); } catch (e) {} self.setState({ theme: n }); },
      menuOpen: S.menu, menuOpenStr: S.menu ? 'true' : 'false', menuIcon: S.menu ? 'M6 6l12 12M18 6L6 18' : 'M4 8h16M4 16h16',
      toggleMenu: function () { self.setState({ menu: !self.state.menu }); }, closeMenu: function () { self.setState({ menu: false }); },
      mfWords: MF.split(' ').map(function (w) { return { t: w }; }), pb: pb,
      steps: steps, dm: dm, how: { s1: S.step === 0, s2: S.step === 1, s3: S.step === 2, label: STEPS[S.step][3] },
      flowCls: 'flow' + (S.auto && !this.reduced ? ' auto' : '') + (S.paused ? ' paused' : ''),
      flowPause: function () { self.setState({ paused: true }); }, flowResume: function () { self.setState({ paused: false }); },
      flowNext: function (e) { if (e && e.animationName && e.animationName.indexOf('prog') < 0) return; if (self.state.auto) self.setState({ step: (self.state.step + 1) % 3 }); },
      stopAuto: stop, resetDemo: function () { self.setState({ demo: SEED.slice(), auto: false }); }, demoChanged: S.demo !== SEED && JSON.stringify(S.demo) !== JSON.stringify(SEED),
      sv: SV, svCur: setSV('cur'), svTgt: setSV('tgt'), svDays: setSV('days')
    };
  }
}
