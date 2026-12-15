// RUVIA-005C: what a person sees when a part of RUVIA cannot be shown, instead of React Router's built-in developer
// error page. The usual cause is a screen whose code has not been downloaded yet when the connection drops: screens
// already opened keep working, and saved records stay in this browser. RUVIA does not claim offline support.
// Uses the existing ErrorState banner (.banner.bad) and buttons; nothing new is styled.
import { useLocation, useRouteError } from 'react-router';
import { Button, ButtonLink } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useTheme } from '../hooks/useTheme';

/** A screen's code could not be downloaded (connection lost, or an old tab after a new version was published). */
function isLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Failed to fetch|Load failed|ChunkLoadError/i.test(msg);
}

function errorText(err: unknown): { title: string; body: string } {
  return isLoadError(err)
    ? { title: 'This screen could not be loaded', body: 'Your browser could not download this part of RUVIA, usually because the connection dropped. Screens you already opened keep working. Your saved records stay in this browser. Reconnect, then try again.' }
    : { title: 'Something went wrong showing this screen', body: 'Reloading usually fixes it. Your saved records stay in this browser; this error does not delete them.' };
}

/** Inside the workspace: replaces only the screen, so the navigation and other screens stay usable. */
export function ScreenError({ error }: { error?: unknown }) {
  const routeError = useRouteError();
  const err = error ?? routeError;
  const t = errorText(err);
  useDocumentTitle(t.title + ' · RUVIA');
  return (
    <ErrorState title={t.title} actions={<Button onClick={() => window.location.reload()}>Try again</Button>}>{t.body}</ErrorState>
  );
}

/** The landing page or the workspace itself could not be shown. */
export function RouteError() {
  const err = useRouteError();
  const { dark } = useTheme();
  const { pathname } = useLocation();
  const t = errorText(err);
  useDocumentTitle(t.title + ' · RUVIA');
  return (
    <div className="rv-wrap">
      <div className={'rv' + (dark ? ' dark' : '')}>
        <main className="content">
          <ErrorState title={t.title} actions={<><Button onClick={() => window.location.reload()}>Try again</Button>{pathname !== '/' && <ButtonLink to="/" variant="ghost">RUVIA home</ButtonLink>}</>}>
            {t.body}
          </ErrorState>
        </main>
      </div>
    </div>
  );
}
