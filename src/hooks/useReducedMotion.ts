import { useState } from 'react';
import { gsap } from 'gsap';

/** Reads prefers-reduced-motion once, when the component mounts (as V2.1 did). */
export function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export function useReducedMotion(): boolean {
  const [reduced] = useState(prefersReducedMotion);
  return reduced;
}

/**
 * The V2.1 entrance for dialogs and toasts: fade in while rising `dy` pixels.
 *
 * V2.1 tweened GSAP's `y`, which makes GSAP rewrite the element's whole `transform`. The approved CSS centres
 * the desktop dialog with `transform: translate(-50%, -50%)` and the toast with `translateX(-50%)`; GSAP reads
 * those back as fixed pixels and then replaces the vertical part with the tween's value, so the desktop dialog
 * ended half its height too low (its buttons could fall below a 900 px screen) and a toast whose text changed
 * width drifted off centre. Tweening the separate CSS `translate` property moves the element the same way
 * without touching `transform`, and clearing it afterwards hands positioning back to the stylesheet (including
 * the phone layout, where the same elements have `transform: none`).
 */
export function riseIn(el: Element, dy: number, duration: number) {
  return gsap.fromTo(el, { opacity: 0, translate: `0px ${dy}px` }, { opacity: 1, translate: '0px 0px', duration, ease: 'power2.out', clearProps: 'opacity,translate' });
}
