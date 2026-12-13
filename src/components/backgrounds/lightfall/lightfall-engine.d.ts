// Types for the unchanged Lightfall port (lightfall-engine.js). Option names and defaults are React Bits'.
export interface LightfallOptions {
  colors?: string[];
  backgroundColor?: string;
  speed?: number;
  streakCount?: number;
  streakWidth?: number;
  streakLength?: number;
  glow?: number;
  density?: number;
  twinkle?: number;
  zoom?: number;
  backgroundGlow?: number;
  headGlow?: number;
  depth?: number;
  bloom?: number;
  opacity?: number;
  mouseInteraction?: boolean;
  mouseStrength?: number;
  mouseRadius?: number;
  mouseDampening?: number;
  lens?: number;
  holdToWarp?: boolean;
  intro?: boolean;
  fade?: number;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
}

export interface LightfallHandle {
  /** Changes settings in place (as a prop change would) without restarting the intro. */
  update(options: LightfallOptions): void;
  /** Stops the loop, removes listeners and frees every GL resource. */
  destroy(): void;
}

export declare const LF: {
  /** Returns null when WebGL2 or a shader is unavailable; the caller shows the CSS fallback. */
  mount(container: HTMLElement, canvas: HTMLCanvasElement, options: LightfallOptions, onRestored?: () => void): LightfallHandle | null;
};
