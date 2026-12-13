import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { BrandSymbol } from '../components/brand/Brand';
import { NavItem } from '../components/navigation/NavItem';
import { Button, IconButton } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import type { IconName } from '../components/ui/icons';
import { Dialog } from '../components/ui/Overlay';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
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
 * phone bottom bar (container query at 760px), shared theme. Screens render in <Outlet />.
 * Phase 1: navigation, theme, help and layout are real; the financial screens are engineering shells.
 */
export function WorkspaceLayout() {
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const path = useLocation().pathname.replace(/\/+$/, '') || '/';
  const [collapsed, setCollapsed] = useState(false);
  const [modal, setModal] = useState<'add' | 'help' | null>(null);
  useDocumentTitle('RUVIA workspace');

  const navIdx = NAV_MAIN.findIndex((n) => n.to === path);
  const themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const collapseLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const openAdd = () => setModal('add');
  const close = () => setModal(null);

  return (
    <div className="rv-wrap">
      <div className={'rv' + (dark ? ' dark' : '')}>
        <header className="rv-head">
          <Link className="rv-logo" to="/" aria-label="RUVIA home"><BrandSymbol /><span className="mono hide-m">Ruvia · Workspace</span></Link>
          <IconButton quiet icon="upload" label="Import a CSV" onClick={() => navigate('/app/capture')} />
          <IconButton quiet icon="help" label="Help" onClick={() => setModal('help')} />
          <IconButton icon={dark ? 'sun' : 'moon'} label={themeLabel} onClick={toggle} />
          <Button className="hide-m" icon="plus" onClick={openAdd}>Add transaction</Button>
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
              <button className="navb" onClick={() => setModal('help')} title="Help"><Icon name="help" /><span className="lbl">Help</span></button>
            </div>
            <div className="side-foot">
              <Button block className="lbl" icon="plus" onClick={openAdd}>Add transaction</Button>
              <IconButton icon={collapsed ? 'expand' : 'collapse'} label={collapseLabel} onClick={() => setCollapsed((c) => !c)} />
            </div>
          </aside>

          <div className="rv-main">
            <main className="content" id="rv-main"><Outlet /></main>
            <nav className="bnav" aria-label="Main">
              {NAV_MAIN.slice(0, 2).map((n) => <NavItem key={n.to} to={n.to} label={n.label} short={n.short} icon={n.icon} active={path === n.to} />)}
              <button className="add" onClick={openAdd} aria-label="Add transaction"><Icon name="plus" size={20} /><span>Add</span></button>
              {NAV_MAIN.slice(2).map((n) => <NavItem key={n.to} to={n.to} label={n.label} short={n.short} icon={n.icon} active={path === n.to} />)}
            </nav>
          </div>
        </div>

        {modal === 'add' && (
          <Dialog title="Add transaction" onClose={close} footer={<Button onClick={close}>Close</Button>}>
            <div className="banner amb" role="status">
              <b>In development: not migrated yet</b>
              <span>Adding, editing and saving transactions moves into this standalone app in Phase 2 (RUVIA-002). Nothing is recorded here yet.</span>
            </div>
          </Dialog>
        )}
        {modal === 'help' && (
          <Dialog title="How RUVIA works" onClose={close} footer={<Button onClick={close}>Got it</Button>}>
            <ol className="plist" style={{ gap: '10px' }}><li><b>Record your money.</b> Add transaction for anything you receive or spend.</li><li><b>Find anything.</b> Transactions has search, type, category and date filters.</li><li><b>Fix mistakes.</b> Open any record to edit or delete it. Every total updates straight away.</li><li><b>Set a goal.</b> Savings Studio shows progress, days left, the daily amount and a what-if simulator.</li><li><b>Understand it.</b> Smart alerts and Insights show each number and how it was worked out.</li></ol>
            <p className="mono mut">Everything stays in this browser. No account needed.</p>
          </Dialog>
        )}
      </div>
    </div>
  );
}
