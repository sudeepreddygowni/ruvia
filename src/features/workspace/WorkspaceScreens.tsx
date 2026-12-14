// The six workspace screens (one file each) and the in-workspace "page doesn't exist" screen.
import { ButtonLink } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/Feedback';

export { CaptureScreen } from './CaptureScreen';
export { InsightsScreen } from './InsightsScreen';
export { OverviewScreen } from './OverviewScreen';
export { SavingsScreen } from './SavingsScreen';
export { SettingsScreen } from './SettingsScreen';
export { TransactionsScreen } from './TransactionsScreen';

export function WorkspaceNotFound() {
  return (
    <ErrorState title="This workspace page doesn't exist" actions={<ButtonLink to="/app">Go to your overview</ButtonLink>}>
      Check the address, or use the navigation.
    </ErrorState>
  );
}
