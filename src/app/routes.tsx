import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import { NotFoundPage } from './NotFoundPage';
import { Root } from './Root';

// Paths from the RUVIA-001 brief. All client-side: static hosts must rewrite /app/* to /index.html.
//
// RUVIA-003 code splitting: the landing page (with the Lightfall hero) and the workspace are separate chunks,
// loaded by the route that needs them, so the workspace never downloads or starts Lightfall and the landing page
// does not carry the workspace. The theme, ledger and router stay in the entry chunk, so the saved theme still
// applies before the first paint. Statement import (Capture) is not split further: its screen is 2.6 kB gzip and
// the CSV parser it uses is shared with Settings (CSV export) and the workspace view models.
// The logo component, used by both route chunks, is imported by main.tsx so it is not a sub-kilobyte chunk.
const landing = () => import('../features/landing/LandingPage').then((m) => ({ Component: m.LandingPage }));
const workspace = () => import('../layouts/WorkspaceLayout').then((m) => ({ Component: m.WorkspaceLayout }));
const screens = () => import('../features/workspace/WorkspaceScreens');
const screen = (pick: (m: Awaited<ReturnType<typeof screens>>) => ComponentType) => () => screens().then((m) => ({ Component: pick(m) }));

export const routes = [
  {
    element: <Root />,
    // Nothing extra to show while the first route's chunk loads (no SSR). RUVIA-004: a component that renders
    // nothing, because React Router treats `hydrateFallbackElement: null` as missing and warns on every load.
    HydrateFallback: () => null,
    children: [
      { path: '/', lazy: landing },
      {
        path: '/app',
        lazy: workspace,
        children: [
          { index: true, lazy: screen((m) => m.OverviewScreen) },
          { path: 'transactions', lazy: screen((m) => m.TransactionsScreen) },
          { path: 'savings', lazy: screen((m) => m.SavingsScreen) },
          { path: 'insights', lazy: screen((m) => m.InsightsScreen) },
          { path: 'capture', lazy: screen((m) => m.CaptureScreen) },
          { path: 'settings', lazy: screen((m) => m.SettingsScreen) },
          { path: '*', lazy: screen((m) => m.WorkspaceNotFound) },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
