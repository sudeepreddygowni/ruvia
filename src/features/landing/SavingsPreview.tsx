import { useState, type ChangeEvent } from 'react';
import { SAVINGS_START, savingsModel, type SavingsInput } from './landingModel';

/** E · Savings. What's left, divided by the days left, rounded up to the next rupee. */
export function SavingsPreview() {
  const [input, setInput] = useState<SavingsInput>(SAVINGS_START);
  const sv = savingsModel(input);
  const set = (k: keyof SavingsInput) => (e: ChangeEvent<HTMLInputElement>) => {
    const v = +e.target.value;
    setInput((o) => ({ ...o, [k]: v }));
  };
  return (
    <section className="sec" aria-labelledby="sv-h">
      <div className="wrap">
        <div className="hd"><h2 className="h2" id="sv-h">Big goals,<br />daily steps.</h2><p>What's left, divided by the days left. Move the sliders.</p></div>
        <div className="sv">
          <div className="in">
            <div className="fld"><div className="top2"><label htmlFor="sv-c">Saved so far</label><output htmlFor="sv-c" className="num">{sv.curText}</output></div><input id="sv-c" type="range" min="0" max="10000" step="50" value={sv.cur} onChange={set('cur')} /></div>
            <div className="fld"><div className="top2"><label htmlFor="sv-t">Target</label><output htmlFor="sv-t" className="num">{sv.tgtText}</output></div><input id="sv-t" type="range" min="500" max="10000" step="100" value={sv.tgt} onChange={set('tgt')} /></div>
            <div className="fld"><div className="top2"><label htmlFor="sv-d">Days left</label><output htmlFor="sv-d" className="num">{sv.daysText}</output></div><input id="sv-d" type="range" min="1" max="90" step="1" value={sv.days} onChange={set('days')} /></div>
          </div>
          <div className="out" aria-live="polite">
            <div><span className="mono mut">SAVE EACH DAY</span><div className="big num" style={{ marginTop: '8px' }}>{sv.dailyText}</div></div>
            <div className="tk"><i style={{ width: sv.pct + '%' }}></i><b className={sv.endCls}></b></div>
            <p className="calc">{sv.formula}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
