import { useEffect, useRef, useState, type AnimationEvent } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { SEED, STEPS, demoChanged, demoModel, type DemoEntry } from './landingModel';

/**
 * D · How it works. One interactive Record / Understand / Save demo (V2.1). The demo is fictional and kept in
 * this component's state only: it never touches the saved ledger. Every entry counts in the totals even though
 * the list shows only the latest six. When the section first comes into view the steps advance on their own
 * (6 s progress bar, paused while the pointer is over it) until the visitor picks a step or adds an entry.
 */
export function HowItWorks() {
  const reduced = useReducedMotion();
  const howRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(false);
  const [paused, setPaused] = useState(false);
  const [demo, setDemo] = useState<DemoEntry[]>(SEED);

  useEffect(() => {
    const el = howRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((en) => {
      if (en[0].isIntersecting) { setAuto(true); io.disconnect(); }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const flowNext = (e: AnimationEvent) => {
    if (e.animationName && e.animationName.indexOf('prog') < 0) return;
    if (auto) setStep((s) => (s + 1) % 3);
  };
  const add = (label: string, amt: number, cat: string) => () => { setAuto(false); setDemo((d) => [{ label, amt, cat }, ...d]); };
  const dm = demoModel(demo);
  const flowCls = 'flow' + (auto && !reduced ? ' auto' : '') + (paused ? ' paused' : '');

  return (
    <section className="sec" id="how" aria-labelledby="how-h">
      <div className="wrap">
        <div className="hd"><h2 className="h2" id="how-h">How it works.</h2><p>Try it here: add entries in step 01 and follow them through. A fictional ₹1,000 goal, 20 days away. Nothing is saved.</p></div>
        <div className={flowCls} ref={howRef} onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
          <div role="tablist" aria-label="How RUVIA works" onAnimationEnd={flowNext}>
            {STEPS.map((s, i) => (
              <button key={s[0]} className="fs" role="tab" aria-selected={step === i ? 'true' : 'false'} aria-controls="how-panel" onClick={() => { setStep(i); setAuto(false); }}>
                <span className="pg"></span><span className="t"><em>{s[0]}</em>{s[1]}</span><span className="fd"><span><p>{s[2]}</p></span></span>
              </button>
            ))}
          </div>
          <div className="win" id="how-panel" role="tabpanel" aria-live="polite">
            <div className="bar mono">
              <span>{STEPS[step][3]}</span>
              <span style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                {demoChanged(demo) && <button className="mono" onClick={() => { setDemo(SEED); setAuto(false); }} style={{ textDecoration: 'underline', textUnderlineOffset: '3px', color: 'var(--ink)' }}>Reset</button>}
                <span>{dm.countText}</span>
              </span>
            </div>
            <div className="bd">
              {step === 0 && (
                <>
                  <div className="acts">{dm.acts.map((a) => <button key={a.label} onClick={add(a.label, a.amount, a.cat)}><span>{a.label}</span><span className="num" style={{ color: a.color }}>{a.amt}</span></button>)}</div>
                  <div className="sum"><div><span className="mono mut">BALANCE</span><b className="num">{dm.balText}</b></div><div><span className="mono mut">IN</span><b className="num" style={{ color: 'var(--inc)' }}>{dm.inText}</b></div><div><span className="mono mut">OUT</span><b className="num">{dm.outText}</b></div></div>
                  {dm.empty && <p className="empty">No entries yet. Start with pocket money.</p>}
                  <div className="ent">
                    {dm.rows.map((r, i) => <div key={i}><span>{r.label}</span><b className="num" style={{ fontWeight: 500, color: r.color }}>{r.amt}</b></div>)}
                    {dm.more && <div><span className="mono mut">{dm.moreText}</span></div>}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  {dm.noSpend && <p className="empty">Record some spending in step 01 to see where it goes.</p>}
                  {dm.hasSpend && (
                    <>
                      <div className="bars">{dm.cats.map((c) => <div className="bar" key={c.name}><span>{c.name}</span><span className="tr"><span className="fl" style={{ width: c.pct + '%', background: c.color }}></span></span><span className="num mono" style={{ textAlign: 'right' }}>{c.pctText}</span></div>)}</div>
                      <p className="calc">{dm.shareCalc}</p>
                    </>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '16px' }}><span style={{ fontSize: '22px', fontWeight: 500, letterSpacing: '-.02em' }}>New cricket bat · ₹1,000</span><span className="big num">{dm.pctText}</span></div>
                  <div className="tk" role="progressbar" aria-label="Demo goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={dm.pct}><i style={{ width: dm.pct + '%' }}></i><b className={dm.endCls}></b></div>
                  <p className="calc">{dm.insight}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
