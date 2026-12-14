import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
// RUVIA-003: keeps two sub-kilobyte components used by both the landing and workspace chunks (logo, skip link)
// in the entry chunk instead of separate tiny files.
import './components/brand/Brand';
import './components/navigation/SkipLink';
import './styles/fonts.css';
import './styles/landing.css';
import './styles/workspace.css';
import './styles/migration.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
