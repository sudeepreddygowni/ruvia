import { Link } from 'react-router';
import { FullLogo } from '../../components/brand/Brand';

/** Footer with the full logo on its white plate and the approved attributions. */
export function PublicFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="row">
          <a className="plate" href="#top" aria-label="RUVIA, back to top"><FullLogo width={60} height={56} /></a>
          <nav aria-label="Footer"><Link to="/app">Open RUVIA</Link><a href="#how">How it works</a><a href="#faq">FAQ and privacy</a></nav>
        </div>
        <div className="attr mono">
          <span>Educational project for the Ignite AI Buildathon 2026 (IAIB), MoneyWise track. Not a bank or financial adviser.</span>
          <span>Hero background: Lightfall by React Bits (reactbits.dev), © 2026 David Haz, MIT + Commons Clause. GSAP 3.15.1. Hanken Grotesk and JetBrains Mono, SIL OFL 1.1.</span>
        </div>
      </div>
    </footer>
  );
}
