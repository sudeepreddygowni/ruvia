import { useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { LedgerProvider } from './LedgerProvider';
import { createRouter } from './routes';
import { ThemeProvider } from './ThemeProvider';

export function App() {
  const [router] = useState(createRouter);
  return (
    <ThemeProvider>
      <LedgerProvider>
        <RouterProvider router={router} />
      </LedgerProvider>
    </ThemeProvider>
  );
}
