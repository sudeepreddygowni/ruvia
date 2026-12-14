import { Link } from 'react-router';
import { useTheme } from '../../hooks/useTheme';
import { SHOWCASE_SIZES, WORKSPACE_CAPTURES, WORKSPACE_CAPTURES_WEBP } from './showcaseAssets';

const ALT = 'The RUVIA workspace overview: available balance ₹2,450, money received ₹4,500, money spent ₹2,050, spending by category and a headphones savings goal at 49%.';

/** B · Product. */
export function ProductShowcase() {
  const { dark } = useTheme();
  const theme = dark ? 'dark' : 'light';
  return (
    <section className="sec" id="product" aria-labelledby="pr-h">
      <div className="wrap">
        <div className="hd"><h2 className="h2" id="pr-h">Your money,<br />at a glance.</h2><p>Balance, spending by category and your savings goal, all from one ledger you control.</p></div>
        <figure className="shot" style={{ margin: 0 }}>
          {/* RUVIA-003: WebP at the size the screen needs, loaded only when the section approaches the viewport; the
              width/height keep its space reserved (no layout shift). key: a theme switch swaps the whole picture. */}
          <picture key={theme}>
            <source type="image/webp" srcSet={WORKSPACE_CAPTURES_WEBP[theme]} sizes={SHOWCASE_SIZES} />
            <img src={WORKSPACE_CAPTURES[theme]} alt={ALT} width={1426} height={920} loading="lazy" decoding="async" />
          </picture>
        </figure>
        <p className="cap mono"><span>The RUVIA workspace, shown with fictional sample data.</span><Link className="mut" to="/app" style={{ textUnderlineOffset: '3px' }}>Open the workspace →</Link></p>
      </div>
    </section>
  );
}
