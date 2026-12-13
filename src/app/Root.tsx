import { Outlet, ScrollRestoration } from 'react-router';

/** Root route: scroll position resets on navigation and is restored on browser back/forward. */
export function Root() {
  return <><ScrollRestoration /><Outlet /></>;
}
