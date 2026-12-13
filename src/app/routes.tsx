import { createBrowserRouter } from 'react-router';
import { LandingPage } from '../features/landing/LandingPage';
import {
  CaptureScreen, InsightsScreen, OverviewScreen, SavingsScreen, SettingsScreen, TransactionsScreen, WorkspaceNotFound,
} from '../features/workspace/WorkspaceScreens';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { NotFoundPage } from './NotFoundPage';
import { Root } from './Root';

// Paths from the RUVIA-001 brief. All client-side: static hosts must rewrite /app/* to /index.html.
export const routes = [
  {
    element: <Root />,
    children: [
      { path: '/', element: <LandingPage /> },
      {
        path: '/app',
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <OverviewScreen /> },
          { path: 'transactions', element: <TransactionsScreen /> },
          { path: 'savings', element: <SavingsScreen /> },
          { path: 'insights', element: <InsightsScreen /> },
          { path: 'capture', element: <CaptureScreen /> },
          { path: 'settings', element: <SettingsScreen /> },
          { path: '*', element: <WorkspaceNotFound /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
