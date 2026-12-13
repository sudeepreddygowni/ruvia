import { Link } from 'react-router';
import { ARROW } from './landingIcons';

/** The large "Open RUVIA" call to action (.btn.l). Navigates to the workspace; no account or onboarding. */
export function OpenRuviaButton() {
  return (
    <Link className="btn l" to="/app">
      Open RUVIA<svg className="arw" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={ARROW} /></svg>
    </Link>
  );
}
