import { gsap } from 'gsap';
import { useLayoutEffect, useRef } from 'react';
import { SkipLink } from '../../components/navigation/SkipLink';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { prefersReducedMotion } from '../../hooks/useReducedMotion';
import { useTheme } from '../../hooks/useTheme';
import { ClosingCta } from './ClosingCta';
import { FaqSection } from './FaqSection';
import { HowItWorks } from './HowItWorks';
import { LightfallHero } from './LightfallHero';
import { ProblemManifesto } from './ProblemManifesto';
import { ProductShowcase } from './ProductShowcase';
import { PublicFooter } from './PublicFooter';
import { PublicNavigation } from './PublicNavigation';
import { SavingsPreview } from './SavingsPreview';

/** The approved V2.1 landing page (landing.template.html), inside its .rx design scope. */
export function LandingPage() {
  const { dark } = useTheme();
  useDocumentTitle('RUVIA: Make every rupee meaningful');
  const navRef = useRef<HTMLElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const actRef = useRef<HTMLDivElement>(null);

  // One restrained entrance, run once when the page mounts (V2.1 intro()). Theme changes do not re-run it.
  // Content is never held back for the background; reduced motion skips it. gsap.context().revert() on
  // unmount removes every inline style GSAP added.
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      if (navRef.current) gsap.from(navRef.current, { y: -12, opacity: 0, duration: 0.6, ease: 'power2.out' });
      if (h1Ref.current) gsap.from(h1Ref.current.querySelectorAll('.in'), { yPercent: 108, duration: 1.05, ease: 'power4.out', stagger: 0.11, delay: 0.12 });
      if (subRef.current) gsap.from(subRef.current, { y: 14, opacity: 0, duration: 0.8, ease: 'power2.out', delay: 0.5 });
      if (actRef.current) gsap.from(actRef.current, { y: 14, opacity: 0, duration: 0.8, ease: 'power2.out', delay: 0.65 });
    });
    return () => ctx.revert();
  }, []);

  return (
    <div className={'rx' + (dark ? ' dark' : '')}>
      <SkipLink target="main" />
      <PublicNavigation navRef={navRef} />
      <main id="main">
        <LightfallHero h1Ref={h1Ref} subRef={subRef} actRef={actRef} />
        <ProductShowcase />
        <ProblemManifesto />
        <HowItWorks />
        <SavingsPreview />
        <FaqSection />
        <ClosingCta />
      </main>
      <PublicFooter />
    </div>
  );
}
