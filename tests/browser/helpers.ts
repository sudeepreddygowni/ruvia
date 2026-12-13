import type { Page } from '@playwright/test';

/**
 * Counts WebGL draw calls and animation frames in the page, so tests can tell how many Lightfall render
 * loops are running. One Lightfall frame = 1 streak pass + 4 bloom levels × 3 passes + 1 composite = 14 draws.
 */
export async function instrumentWebGL(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __draws: number; __frames: number; __gl2: number };
    w.__draws = 0; w.__frames = 0; w.__gl2 = 0;
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (...a: Parameters<typeof draw>) { w.__draws++; return draw.apply(this, a); };
    const get = HTMLCanvasElement.prototype.getContext;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
      if (type === 'webgl2' && this.closest('.hero-lf')) w.__gl2++;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (get as any).call(this, type, ...rest);
    } as typeof get;
    const tick = () => { w.__frames++; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
}

/** Draw calls per animation frame over `ms` (≈14 for one Lightfall loop, ≈28 for two, 0 when paused). */
export async function drawsPerFrame(page: Page, ms = 1200) {
  return page.evaluate(async (ms) => {
    const w = window as unknown as { __draws: number; __frames: number };
    const d0 = w.__draws, f0 = w.__frames;
    await new Promise((r) => setTimeout(r, ms));
    const frames = w.__frames - f0;
    return { draws: w.__draws - d0, frames, perFrame: frames ? (w.__draws - d0) / frames : 0 };
  }, ms);
}

/** Makes WebGL2 unavailable, as on a browser or device without it. */
export async function disableWebGL2(page: Page) {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
      if (type === 'webgl2') return null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (get as any).call(this, type, ...rest);
    } as typeof get;
  });
}

export async function webglRenderer(page: Page): Promise<string> {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'no WebGL2';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'WebGL2 (renderer hidden)';
  });
}

export async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
