import { useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { createRouter } from './routes';
import { ThemeProvider } from './ThemeProvider';

export function App() {
  const [router] = useState(createRouter);
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
