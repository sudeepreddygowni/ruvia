// Phase 1 workspace routes. Page headers are the approved V2.1 copy; bodies are engineering shells,
// except Settings > Appearance, which is the real shared theme control.
import { ButtonLink } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/Feedback';
import { SegmentedControl } from '../../components/ui/Form';
import { useTheme } from '../../hooks/useTheme';
import type { ThemePref } from '../../lib/storage/theme';
import { EngineeringShell } from './EngineeringShell';

function PageHeader({ title, sub }: { title: string; sub: string }) {
  return <div className="ph"><div><h1>{title}</h1><p>{sub}</p></div></div>;
}

export function OverviewScreen() {
  return (
    <>
      <PageHeader title="Your overview" sub="Understand your money at a glance." />
      <EngineeringShell screen="Overview" includes="available balance, money received and spent, spending by category, goal progress, smart alerts and recent records." />
    </>
  );
}

export function TransactionsScreen() {
  return (
    <>
      <PageHeader title="Transactions" sub="Every rupee, accounted for." />
      <EngineeringShell screen="Transactions" includes="saved history newest first, search, type, category and date filters, details, edit and delete with undo." />
    </>
  );
}

export function SavingsScreen() {
  return (
    <>
      <PageHeader title="Savings Studio" sub="See how today's choices shape your goal." />
      <EngineeringShell screen="Savings Studio" includes="savings target and date, progress, days left, daily requirement and the what-if simulator." />
    </>
  );
}

export function InsightsScreen() {
  return (
    <>
      <PageHeader title="Insights" sub="What your records are telling you, with the working shown." />
      <EngineeringShell screen="Insights" includes="category share, goal gap, daily target and this-week comparison, each with its calculation." />
    </>
  );
}

export function CaptureScreen() {
  return (
    <>
      <PageHeader title="Capture" sub="Import a fictional CSV statement instead of typing every entry." />
      <EngineeringShell screen="Capture" includes="CSV upload, preview with fixes, duplicate flags and confirmed import." />
    </>
  );
}

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' },
];

export function SettingsScreen() {
  const { pref, setPref } = useTheme();
  return (
    <>
      <PageHeader title="Settings" sub="Appearance, sample data and your saved records." />
      <div className="set">
        <section className="card" aria-labelledby="s1">
          <div className="ch"><h2 id="s1">Appearance</h2></div>
          <SegmentedControl name="theme" label="Theme" value={pref} options={THEME_OPTIONS} onChange={setPref} />
          <p className="mono mut" style={{ marginTop: '10px' }}>Saved in this browser and shared with the RUVIA landing page.</p>
        </section>
        <section className="card" aria-labelledby="s2">
          <div className="ch"><h2 id="s2">Your data</h2></div>
          <EngineeringShell screen="Sample data and backups" includes="fictional sample records, CSV export, JSON backup and restore, and delete all." />
        </section>
      </div>
    </>
  );
}

export function WorkspaceNotFound() {
  return (
    <ErrorState title="This workspace page doesn't exist" actions={<ButtonLink to="/app">Go to your overview</ButtonLink>}>
      Check the address, or use the navigation.
    </ErrorState>
  );
}
