import type { Ref } from 'react';
import { Lightfall } from '../../components/backgrounds/lightfall/Lightfall';
import { useTheme } from '../../hooks/useTheme';
import { OpenRuviaButton } from './OpenRuviaButton';

interface HeroRefs {
  h1Ref?: Ref<HTMLHeadingElement>;
  subRef?: Ref<HTMLParagraphElement>;
  actRef?: Ref<HTMLDivElement>;
}

/** A · Hero. The Lightfall canvas sits behind the content (z-index −2, pointer-events: none). */
export function LightfallHero({ h1Ref, subRef, actRef }: HeroRefs) {
  const { dark } = useTheme();
  return (
    <section className="hero" id="top" aria-labelledby="hero-h">
      <Lightfall dark={dark} />
      <div className="hero-veil" aria-hidden="true"></div>
      <div className="wrap">
        <h1 id="hero-h" ref={h1Ref}><span className="ln"><span className="in">Make every rupee</span></span> <span className="ln"><span className="in">meaningful.</span></span></h1>
        <p className="sub" ref={subRef}>Track your money. Understand your spending. Reach your goals.</p>
        <div className="act" ref={actRef}><OpenRuviaButton /><span className="mono mut">No account required.</span></div>
      </div>
    </section>
  );
}
