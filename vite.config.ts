/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * RUVIA-003: the landing page and the workspace are lazy route chunks (src/app/routes.tsx). Without a hint the
 * browser only asks for them after the entry chunk has downloaded and run, which delayed the workspace's first
 * paint in the Lighthouse mobile run (FCP 0.75 s → 1.67 s). This writes a small inline script into index.html that
 * preloads the chunks of the route being opened (/app… → workspace, anything else → landing) in parallel with the
 * entry. Production build only; file names come from the bundle.
 */
function preloadRouteChunks(): Plugin {
  return {
    name: 'ruvia-preload-route-chunks',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const chunks = Object.values(ctx.bundle ?? {}).filter((c) => c.type === 'chunk');
        const entry = chunks.find((c) => c.isEntry);
        const filesFor = (pattern: RegExp) => {
          const out = new Set<string>();
          const add = (file: string) => {
            const c = chunks.find((x) => x.fileName === file);
            if (!c || c === entry || out.has(file)) return;
            out.add(file);
            c.imports.forEach(add);
          };
          chunks.filter((c) => c.facadeModuleId && pattern.test(c.facadeModuleId)).forEach((c) => add(c.fileName));
          return [...out].map((f) => '/' + f);
        };
        const landing = filesFor(/[\\/]features[\\/]landing[\\/]LandingPage\.tsx$/);
        const workspace = filesFor(/[\\/](layouts[\\/]WorkspaceLayout|features[\\/]workspace[\\/]WorkspaceScreens)\.tsx$/);
        if (!landing.length || !workspace.length) throw new Error('preloadRouteChunks: route chunks not found');
        const js = `(function(){var w=${JSON.stringify(workspace)},l=${JSON.stringify(landing)};` +
          `var p=location.pathname,f=p==='/app'||p.indexOf('/app/')===0?w:p==='/'?l:[];` +
          `f.forEach(function(h){var e=document.createElement('link');e.rel='modulepreload';e.href=h;document.head.appendChild(e);});})();`;
        return [{ tag: 'script', children: js, injectTo: 'head' }];
      },
    },
  };
}

// Static single-page app: `vite build` writes dist/, which any static host can serve.
// Hosts must rewrite unknown paths to /index.html so /app/* deep links survive a refresh (see vercel.json).
export default defineConfig({
  plugins: [react(), preloadRouteChunks()],
  build: {
    target: 'es2022',
    // RUVIA-003: no source maps in the production build (they published the full original source next to the
    // site, 2.4 MB). `npm run dev` is unaffected: Vite serves its own source maps in development.
    sourcemap: false,
  },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx,js}'],
    environment: 'node',
  },
});
