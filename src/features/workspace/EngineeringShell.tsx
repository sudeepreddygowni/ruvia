import { EmptyState } from '../../components/ui/Feedback';

/**
 * Marks a workspace screen that is not migrated yet. Shown instead of any financial figures so the
 * standalone app never presents unfinished functionality as working. Removed screen by screen in Phase 2.
 */
export function EngineeringShell({ screen, includes }: { screen: string; includes: string }) {
  return (
    <EmptyState title={'Engineering shell: ' + screen}>
      <span className="tag t-amb">IN DEVELOPMENT · RUVIA-002</span>
      <p>This screen is not migrated to the standalone app yet. It will contain: {includes}</p>
      <p className="mono">The approved V2.1 version is preserved in reference/approved-v2.1.</p>
    </EmptyState>
  );
}
