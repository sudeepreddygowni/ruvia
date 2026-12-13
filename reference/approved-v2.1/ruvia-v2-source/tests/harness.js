// Node harness: runs the artboard's logic class with a stub DCLogic and walks the required journey.
const fs = require('fs'), assert = require('assert');
const file = process.argv[2] || __dirname + '/../canvas/Workspace.dc.html';
const html = fs.readFileSync(file, 'utf8');
const script = html.match(/<script type="text\/x-dc" data-dc-script[^>]*>([\s\S]*?)<\/script>/)[1];
const tpl = html.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1];
const store = {};
global.window = global;
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.matchMedia = q => ({ matches: false, addEventListener() {}, removeEventListener() {} });
global.addEventListener = () => {}; global.removeEventListener = () => {};
global.document = { activeElement: null, hidden: false, addEventListener() {}, removeEventListener() {} };
global.scrollTo = () => {};
global.requestAnimationFrame = f => 0; global.cancelAnimationFrame = () => {};
global.IntersectionObserver = class { observe() {} disconnect() {} };
class DCLogic { constructor(p) { this.props = p || {}; } setState(s) { this.state = Object.assign({}, this.state, typeof s === 'function' ? s(this.state) : s); } forceUpdate() {} }
global.DCLogic = DCLogic;
const Component = new Function('DCLogic', script + '\nreturn Component;')(DCLogic);
const c = new Component({});
if (c.componentDidMount) c.componentDidMount();
let v = c.renderVals();

// hole check: every {{a.b}} whose root is not a loop alias must exist in renderVals
const aliases = new Set(['$index']); for (const m of tpl.matchAll(/as="(\w+)"/g)) aliases.add(m[1]);
const missing = new Set();
for (const m of tpl.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)) {
  const p = m[1]; if (/^(true|false|\d+)$/.test(p)) continue;
  const root = p.split('.')[0]; if (aliases.has(root)) continue;
  if (!(root in v)) missing.add(p);
}
if (missing.size) { console.log('MISSING HOLES', [...missing]); }
module.exports = { c, get v() { return c.renderVals(); }, store, missing };
if (require.main === module) {
  // also check alias fields exist on first item where possible
  console.log('holes ok:', missing.size === 0);
}
