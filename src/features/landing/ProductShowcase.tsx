import { Link } from 'react-router';
import { useTheme } from '../../hooks/useTheme';
import { WORKSPACE_CAPTURES } from './showcaseAssets';

const ALT = 'The RUVIA workspace overview: available balance ₹2,450, money received ₹4,500, money spent ₹2,050, spending by category and a headphones savings goal at 49%.';

/** B · Product. */
export function ProductShowcase() {
  const { dark } = useTheme();
  const src = dark ? WORKSPACE_CAPTURES.dark : WORKSPACE_CAPTURES.light;
  return (
    <section className="sec" id="product" aria-labelledby="pr-h">
      <div className="wrap">
        <div className="hd"><h2 className="h2" id="pr-h">Your money,<br />at a glance.</h2><p>Balance, spending by category and your savings goal, all from one ledger you control.</p></div>
        <figure className="shot" style={{ margin: 0 }}>
          {src
            ? <img src={src} alt={ALT} width={1426} height={920} />
            : (
              <div className="shot-ph" role="img" aria-label="Placeholder: the workspace screenshot will be added after the workspace migration.">
                <span className="mono">DEVELOPMENT PLACEHOLDER · WORKSPACE CAPTURE ({dark ? 'DARK' : 'LIGHT'}) PENDING</span>
              </div>
            )}
        </figure>
        <p className="cap mono"><span>The RUVIA workspace, shown with fictional sample data.</span><Link className="mut" to="/app" style={{ textUnderlineOffset: '3px' }}>Open the workspace →</Link></p>
      </div>
    </section>
  );
}
