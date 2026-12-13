// React wrapper around the unchanged Lightfall port (lightfall-engine.js, React Bits @ c58b18c,
// © 2026 David Haz, MIT + Commons Clause, see LICENSE.md in this folder).
//
// Lifecycle, matching V2.1 landing-logic.js:
//   - mounted once per hero; theme changes call update() so the 2.6 s intro never replays;
//   - unmount (route change) calls destroy(), which cancels the frame loop, removes listeners, deletes every
//     GL object and, because the canvas has left the page, releases the WebGL context;
//   - a lost-and-restored context remounts on the same canvas;
//   - React Strict Mode mounts, destroys and mounts again in development: destroy() is complete, so only one
//     frame loop is ever left running;
//   - no WebGL2 (or a shader fails to compile): LF.mount returns null and the container gets the approved
//     static CSS gradient (.hero-lf.fb);
//   - the engine pauses itself when the hero is off screen (IntersectionObserver) or the tab is hidden, and
//     honours prefers-reduced-motion (no intro, no motion, no cursor lens).
import { useEffect, useRef, useState } from 'react';
import { lfOptions } from '../../../features/landing/landingModel';
import { LF, type LightfallHandle } from './lightfall-engine';

type Status = 'pending' | 'webgl2' | 'fallback';

export function Lightfall({ dark }: { dark: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<LightfallHandle | null>(null);
  const darkRef = useRef(dark);
  const [status, setStatus] = useState<Status>('pending');

  useEffect(() => {
    const box = boxRef.current, canvas = canvasRef.current;
    if (!box || !canvas) return;
    let disposed = false;
    const mount = (): LightfallHandle | null => {
      try { return LF.mount(box, canvas, lfOptions(darkRef.current, window.innerWidth), restore); } catch { return null; }
    };
    const restore = () => {
      if (disposed) return;
      handleRef.current?.destroy();
      handleRef.current = mount();
      setStatus(handleRef.current ? 'webgl2' : 'fallback');
    };
    handleRef.current = mount();
    // Reflect the result of syncing with an external system (WebGL2 availability) in React state.
    setStatus(handleRef.current ? 'webgl2' : 'fallback');
    return () => {
      disposed = true;
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, []);

  // Theme switch: update the running renderer in place.
  useEffect(() => {
    if (darkRef.current === dark) return;
    darkRef.current = dark;
    handleRef.current?.update(lfOptions(dark, window.innerWidth));
  }, [dark]);

  return (
    <div className={'hero-lf' + (status === 'fallback' ? ' fb' : '')} ref={boxRef} aria-hidden="true" data-lightfall={status}>
      <canvas ref={canvasRef} />
    </div>
  );
}
