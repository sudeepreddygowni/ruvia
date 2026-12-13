import { useState, type Ref } from 'react';
import { Link } from 'react-router';
import { BrandSymbol } from '../../components/brand/Brand';
import { useTheme } from '../../hooks/useTheme';
import { LANDING_MOON, LANDING_SUN, MENU_CLOSED, MENU_OPEN } from './landingIcons';

const Svg = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={d} /></svg>
);

export function PublicNavigation({ navRef }: { navRef?: Ref<HTMLElement> }) {
  const { dark, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const closeMenu = () => setMenuOpen(false);
  return (
    <>
      <header className="top" ref={navRef}>
        <div className="wrap">
          <a className="logo" href="#top" aria-label="RUVIA home"><BrandSymbol /></a>
          <nav className="nl" aria-label="Primary"><a href="#product">Product</a><a href="#how">How it works</a><a href="#faq">FAQ</a></nav>
          <button className="ib" onClick={toggle} aria-label={themeLabel} title={themeLabel}><Svg d={dark ? LANDING_SUN : LANDING_MOON} /></button>
          <button className="ib mb" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen ? 'true' : 'false'} aria-controls="mm" aria-label="Menu"><Svg d={menuOpen ? MENU_OPEN : MENU_CLOSED} /></button>
        </div>
      </header>
      {menuOpen && (
        <nav className="mm" id="mm" aria-label="Mobile">
          <a href="#product" onClick={closeMenu}>Product</a>
          <a href="#how" onClick={closeMenu}>How it works</a>
          <a href="#faq" onClick={closeMenu}>FAQ</a>
          <Link to="/app">Open RUVIA</Link>
        </nav>
      )}
    </>
  );
}
