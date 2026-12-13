const assert = require('assert');
const H = require('./harness.js');
const c = H.c; let v = H.v;
const ev = (value, extra) => Object.assign({ target: Object.assign({ value, checked: value }, extra || {}), preventDefault() {}, stopPropagation() {} });
const steps = [];
const step = (n, fn) => { fn(); steps.push(n); console.log('PASS', n); };
assert.equal(H.missing.size, 0, 'missing holes');

step('empty ledger state', () => { v = H.v; assert.ok(v.noTx); assert.equal(v.balText, '₹0'); assert.ok(v.g.none); assert.equal(v.alerts.length, 2); });
step('add ₹500 income', () => {
  H.v.openAdd(); v = H.v; assert.ok(v.m.tx);
  v.fmType(ev('income')); H.v.fmAmount(ev('500')); H.v.fmCat(ev('Pocket money')); H.v.saveTx(ev());
  v = H.v; assert.ok(!v.m.dlg); assert.equal(v.incText, '₹500'); assert.equal(v.balText, '₹500');
  assert.ok(JSON.parse(H.store['ruvia.v1']).transactions.length === 1);
});
step('validation keeps form', () => {
  H.v.openAdd(); H.v.fmAmount(ev('-5')); H.v.saveTx(ev()); v = H.v;
  assert.ok(v.m.tx); assert.ok(v.fm.e.amount); assert.ok(v.fm.e.category); assert.equal(v.fm.amount, '-5');
  H.v.fmDate(ev('2099-01-01')); H.v.fmAmount(ev('abc')); H.v.saveTx(ev()); v = H.v; assert.ok(v.fm.e.date); assert.ok(v.fm.e.amount);
  H.v.closeModal();
});
step('add ₹100 food expense', () => {
  H.v.openAdd(); H.v.fmAmount(ev('100')); H.v.fmCat(ev('Food and snacks')); H.v.fmNote(ev('Canteen samosa')); H.v.saveTx(ev());
  v = H.v; assert.equal(v.expText, '₹100'); assert.equal(v.balText, '₹400'); assert.equal(v.cats[0].pctText, '100%');
  assert.ok(/Food and snacks represent 100%/.test(v.alerts[0].text));
});
step('edit expense to ₹150', () => {
  const row = H.v.recent.find(r => r.title === 'Canteen samosa'); row.edit(); v = H.v;
  assert.equal(v.fm.amount, '100'); H.v.fmAmount(ev('150')); H.v.saveTx(ev()); v = H.v;
  assert.equal(v.expText, '₹150'); assert.equal(v.balText, '₹350'); assert.equal(v.recent.find(r => r.title === 'Canteen samosa').amtText, '−₹150.00');
});
step('search + category/date filter', () => {
  H.v.goTxAll(); H.v.fq(ev('samosa')); v = H.v; assert.equal(v.rows.length, 1); assert.equal(v.f.countText, 'Showing 1 of 2 records');
  H.v.fq(ev('')); H.v.fcat(ev('Food and snacks')); H.v.frange(ev('today')); v = H.v; assert.equal(v.rows.length, 1);
  H.v.fcat(ev('Travel')); v = H.v; assert.ok(v.f.none); assert.equal(v.balText, '₹350', 'global balance unaffected by filter');
  H.v.clearFilters(); v = H.v; assert.equal(v.rows.length, 2);
});
step('delete with confirm + undo', () => {
  const row = H.v.rows.find(r => r.title === 'Canteen samosa'); row.del(); v = H.v; assert.ok(v.m.confirm); v.cf.go(); v = H.v;
  assert.equal(v.expText, '₹0'); assert.equal(v.balText, '₹500'); assert.ok(v.noExpenses); assert.ok(v.toast.undo);
  v.toast.undo(); v = H.v; assert.equal(v.balText, '₹350');
  H.v.rows.find(r => r.title === 'Canteen samosa').del(); H.v.cf.go(); v = H.v; assert.equal(v.balText, '₹500');
});
step('goal + daily requirement', () => {
  H.v.openGoalNew(); H.v.gfName(ev('Wireless headphones')); H.v.gfTarget(ev('5000'));
  const RVd = new Date(); RVd.setDate(RVd.getDate() + 25); const pad = n => String(n).padStart(2, '0');
  H.v.gfDate(ev(RVd.getFullYear() + '-' + pad(RVd.getMonth() + 1) + '-' + pad(RVd.getDate()))); H.v.saveGoal(ev()); v = H.v;
  assert.ok(v.g.has); assert.equal(v.g.pctText, '10%'); assert.equal(v.g.remainingText, '₹4,500'); assert.equal(v.g.daysText, '25 days'); assert.equal(v.g.dailyText, '₹180 / day');
  assert.ok(/25 days remaining.*₹180 per day/.test(v.alerts[1].text));
  H.v.openGoalNew(); H.v.gfDate(ev('2020-01-01')); H.v.gfName(ev('x')); H.v.gfTarget(ev('10')); H.v.saveGoal(ev()); assert.ok(H.v.gf.e.date); H.v.closeModal();
});
step('simulator does not touch ledger', () => {
  const before = H.store['ruvia.v1'];
  H.v.simDaily(ev('80')); H.v.simDays(ev('25')); v = H.v; assert.equal(v.sim.projText, '₹2,500'); assert.equal(v.sim.gapText, '₹2,500'); assert.equal(v.sim.gapLabel, 'Projected shortfall');
  H.v.simDaily(ev('180')); v = H.v; assert.equal(v.sim.projText, '₹5,000');
  assert.equal(H.store['ruvia.v1'], before);
});
step('sample data figures', () => {
  H.v.askDeleteAll(); H.v.cf.go(); H.v.loadSample(); v = H.v;
  assert.equal(v.incText, '₹4,500'); assert.equal(v.expText, '₹2,050'); assert.equal(v.balText, '₹2,450');
  assert.equal(v.g.pctText, '49%'); assert.equal(v.g.remainingText, '₹2,550'); assert.equal(v.g.dailyText, '₹102 / day');
  assert.deepEqual(v.cats.map(c => c.pctText), ['40%', '30%', '20%', '10%']);
  assert.ok(/40%/.test(v.alerts[0].text)); assert.ok(/₹102 per day/.test(v.alerts[1].text)); assert.equal(v.alerts.length, 3);
  H.v.simReset(); H.v.simDaily(ev('80')); H.v.simDays(ev('25')); v = H.v; assert.equal(v.sim.projText, '₹4,450'); assert.equal(v.sim.gapText, '₹550');
  H.v.simDaily(ev('110')); v = H.v; assert.equal(v.sim.projText, '₹5,200'); assert.equal(v.sim.gapLabel, 'Projected surplus'); assert.equal(v.sim.gapText, '₹200');
  assert.ok(/₹820\.00 ÷ ₹2,050\.00 × 100 = 40\.0%/.test(v.ins.shareCalc));
});
step('csv import', () => {
  H.v.goCapture(); H.v.imSample(); v = H.v; assert.equal(v.im.rows.length, 8);
  assert.equal(v.im.rows.filter(r => r.status === 'Ready').length, 5); assert.equal(v.im.rows.filter(r => r.status === 'Possible duplicate').length, 1);
  v.im.rows[6].setCat(ev('Shopping')); v = H.v; assert.equal(v.im.rows[6].status, 'Ready');
  const n = H.v.txs; H.v.imConfirm(); v = H.v; assert.equal(c.state.txs.length, 13 + 6); assert.ok(!v.m.dlg);
});
step('persist across reload', () => {
  const saved = JSON.parse(H.store['ruvia.v1']).transactions.length; c.state.txs = []; c.load(); assert.equal(c.state.txs.length, saved);
});
step('corrupt data detected', () => {
  const keep = H.store['ruvia.v1']; H.store['ruvia.v1'] = '{oops'; c.load(); v = H.v; assert.ok(v.corrupt); assert.ok(v.noTx); H.store['ruvia.v1'] = keep; c.load();
});
step('storage unavailable never fakes save', () => {
  const real = global.localStorage.setItem; global.localStorage.setItem = () => { throw new Error('quota'); };
  H.v.openAdd(); H.v.fmAmount(ev('10')); H.v.fmCat(ev('Travel')); H.v.saveTx(ev()); v = H.v;
  assert.ok(v.noStorage); assert.ok(/Not saved/.test(v.toast.msg)); global.localStorage.setItem = real;
});
step('theme toggle persists', () => { c.state.storageOK = true; H.v.toggleTheme(); assert.equal(H.store['ruvia.theme'], 'dark'); assert.ok(/dark/.test(H.v.rootCls)); });
console.log(steps.length, 'journey steps passed');
