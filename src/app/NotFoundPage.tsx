import { useLocation } from 'react-router';
import { ButtonLink } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useTheme } from '../hooks/useTheme';

/** Unknown top-level route: a clear way back, styled with the workspace scope. */
export function NotFoundPage() {
  const { dark } = useTheme();
  const { pathname } = useLocation();
  useDocumentTitle('Page not found · RUVIA');
  return (
    <div className="rv-wrap">
      <div className={'rv' + (dark ? ' dark' : '')}>
        <main className="content">
          <ErrorState title="Page not found" actions={<><ButtonLink to="/" variant="ghost">RUVIA home</ButtonLink><ButtonLink to="/app">Open RUVIA</ButtonLink></>}>
            {'There is no RUVIA page at ' + pathname + '.'}
          </ErrorState>
        </main>
      </div>
    </div>
  );
}
