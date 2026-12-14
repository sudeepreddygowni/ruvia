import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { BrandSymbol } from '../components/brand/Brand';
import { NavItem } from '../components/navigation/NavItem';
import { Button, IconButton } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import type { IconName } from '../components/ui/icons';
import { StorageBanners } from '../features/workspace/StorageBanners';
import { WorkspaceUIProvider } from '../features/workspace/WorkspaceUIProvider';
import { useWorkspaceUI } from '../features/workspace/workspaceUi';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLedger } from '../hooks/useLedger';
import { useTheme } from '../hooks/useTheme';

interface NavDef { to: string; label: string; short: string; icon: IconName }
const NAV_MAIN: NavDef[] = [
  { to: '/app', label: 'Overview', short: 'Overview', icon: 'overview' },
  { to: '/app/transactions', label: 'Transactions', short: 'Activity', icon: 'list' },
  { to: '/app/savings', label: 'Savings Studio', short: 'Goals', icon: 'target' },
  { to: '/app/insights', label: 'Insights', short: 'Insights', icon: 'insights' },
];
const NAV_UTIL: NavDef[] = [
  { to: '/app/capture', label: 'Capture', short: 'Capture', icon: 'upload' },
  { to: '/app/settings', label: 'Settings', short: 'Settings', icon: 'sliders' },
];
/** Height of one .navb row; the active-item indicator slides by this amount (V2.1 navY). */
const NAV_ROW = 44;

/**
 * Workspace shell from the approved V2.1 workspace.template.html: sticky header, collapsible sidebar,
 * phone bottom bar (container query at 760px), shared theme. Screens render in <Outlet />; dialogs, the
 * detail drawer and the toast come from WorkspaceUIProvider, inside the same .rv design scope.
 */
export function WorkspaceLayout() {
  const { dark } = useTheme();
  useDocumentTitle('RUVIA workspace');
  return (
    <div className="rv-wrap">
      <div className={'rv' + (dark ? ' dark' : '')}>
        <WorkspaceUIProvider>
          <WorkspaceShell />
        </WorkspaceUIProvider>
      </div>
    </div>
  );
}

function WorkspaceShell() {
  const { dark, toggle } = useTheme();
  const ui = useWorkspaceUI();
  const ledger = useLedger();
  const path = useLocation().pathname.replace(/\/+$/, '') || '/';
  const [collapsed, setCollapsed] = useState(false);
  const navIdx = NAV_MAIN.findIndex((n) => n.to === path);
  const themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const collapseLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <>
      {/* RUVIA-003: skip link (WCAG 2.4.1); hidden until it receives keyboard focus. */}
      <a href="#rv-main" className="sr-only skip" onClick={(e) => { e.preventDefault(); document.getElementById('rv-main')?.focus(); }}>Skip to content</a>
      <header className="rv-head">
        <Link className="rv-logo" to="/" aria-label="Ruvia · Workspace, RUVIA home"><BrandSymbol /><span className="mono hide-m">Ruvia · Workspace</span></Link>
        {ledger.derived.sampleCount > 0 && <span className="chip sample hide-m" title="Fictional sample records are loaded">SAMPLE DATA</span>}
        <IconButton quiet icon="upload" label="Import a CSV" onClick={() => ui.go('/app/capture')} />
        <IconButton quiet icon="help" label="Help" onClick={ui.openHelp} />
        <IconButton icon={dark ? 'sun' : 'moon'} label={themeLabel} onClick={toggle} />
        <Button className="hide-m" icon="plus" onClick={ui.openAdd}>Add transaction</Button>
      </header>

      <div className="rv-body">
        <aside className={'rv-side' + (collapsed ? ' collapsed' : '')} aria-label="Workspace navigation">
          <span className="mono navlbl lbl">Workspace</span>
          <nav className="nav" aria-label="Primary">
            <span className="nav-ind" style={{ transform: `translateY(${Math.max(0, navIdx) * NAV_ROW}px)`, opacity: navIdx >= 0 ? 1 : 0 }} aria-hidden="true"></span>
            {NAV_MAIN.map((n) => <NavItem key={n.to} to={n.to} label={n.label} icon={n.icon} active={path === n.to} />)}
          </nav>
          <span className="mono navlbl lbl" style={{ marginTop: '20px' }}>Utilities</span>
          <div className="nav">
            {NAV_UTIL.map((n) => <NavItem key={n.to} to={n.to} label={n.label} icon={n.icon} active={path === n.to} />)}
            <button className="navb" onClick={ui.openHelp} title="Help"><Icon name="help" /><span className="lbl">Help</span></button>
          </div>
          <div className="side-foot">
            <Button block className="lbl" icon="plus" onClick={ui.openAdd}>Add transaction</Button>
            <IconButton icon={collapsed ? 'expand' : 'collapse'} label={collapseLabel} onClick={() => setCollapsed((c) => !c)} />
          </div>
        </aside>

        <div className="rv-main">
          <main className="content" id="rv-main" tabIndex={-1}><StorageBanners /><Outlet /></main>
          <nav className="bnav" aria-label="Main">
            {NAV_MAIN.slice(0, 2).map((n) => <NavItem key={n.to} to={n.to} label={n.label} short={n.short} icon={n.icon} active={path === n.to} />)}
            <button className="add" onClick={ui.openAdd} aria-label="Add transaction"><Icon name="plus" size={20} /><span>Add</span></button>
            {NAV_MAIN.slice(2).map((n) => <NavItem key={n.to} to={n.to} label={n.label} short={n.short} icon={n.icon} active={path === n.to} />)}
          </nav>
        </div>
      </div>
    </>
  );
}
