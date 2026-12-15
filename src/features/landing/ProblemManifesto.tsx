import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MF, MF_DIM, manifestoProgress, weekDaysShown, weekModel, wordOpacity } from './landingModel';

const WORDS = MF.split(' ');

/**
 * C · Problem. The manifesto words brighten as you scroll and the fictional week fills in day by day
 * (V2.1 onScroll). Word opacity is written straight to the DOM inside one requestAnimationFrame per scroll,
 * as in the prototype, so scrolling never re-renders React. With reduced motion everything is shown at once.
 */
export function ProblemManifesto() {
  const reduced = useReducedMotion();
  const mfRef = useRef<HTMLParagraphElement>(null);
  const wkRef = useRef<HTMLDivElement>(null);
  const [days, setDays] = useState(reduced ? 7 : 0);

  useEffect(() => {
    if (reduced) return;
    const mf = mfRef.current, wk = wkRef.current;
    const words = mf ? Array.from(mf.querySelectorAll<HTMLElement>('.w')) : [];
    words.forEach((w) => { w.style.opacity = String(MF_DIM); });
    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      if (mf) {
        const r = mf.getBoundingClientRect();
        const p = manifestoProgress(r.top, r.height, vh);
        words.forEach((w, i) => { w.style.opacity = wordOpacity(p, i, words.length); });
      }
      if (wk) setDays(weekDaysShown(wk.getBoundingClientRect().top, vh));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [reduced]);

  const pb = weekModel(days);
  return (
    <section className="sec" aria-labelledby="mf-h">
      <div className="wrap">
        <h2 className="sr-only" id="mf-h">The problem</h2>
        <p className="mf" ref={mfRef}>{WORDS.map((w, i) => <span className="w" key={i}>{w} </span>)}</p>
        <div className="wk" ref={wkRef}>
          <div>
            <div className="days" role="img" aria-label={pb.aria}>
              {pb.days.map((d, i) => (
                <div className={d.cls} key={i}>{d.parts.map((p, j) => <i key={j} style={{ height: p.h + 'px', background: p.c }}></i>)}</div>
              ))}
            </div>
            <div className="dl mono"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
            <div className="legend"><span><i className="sw" style={{ background: '#5825D1' }}></i>Food and snacks</span><span><i className="sw" style={{ background: '#FF952E' }}></i>Entertainment</span><span><i className="sw" style={{ background: '#2C8C99' }}></i>Travel</span></div>
          </div>
          <div className="tot"><b className="num" aria-live="polite">{pb.totalText}</b><span className="mono mut">{pb.caption}</span></div>
        </div>
      </div>
    </section>
  );
}
