import { gsap } from 'gsap';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../hooks/useReducedMotion';

/**
 * V2.1 paintCounters(): the number is already final in the ledger; GSAP only animates the text from the
 * previous value to the new one (0.6 s, power3.out). Any running tween is killed before a new one starts.
 * First render and reduced motion show the final value directly. The element is aria-hidden; screen readers
 * get the final value from a separate sr-only span.
 */
export function useCounter(value: number, format: (v: number) => string) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef<number | null>(null);
  const tween = useRef<gsap.core.Tween | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = value;
    tween.current?.kill();
    tween.current = null;
    if (from === null || from === value || prefersReducedMotion()) { el.textContent = format(value); return; }
    const o = { v: from };
    tween.current = gsap.to(o, {
      v: value, duration: 0.6, ease: 'power3.out',
      onUpdate: () => { el.textContent = format(Math.round(o.v)); },
      onComplete: () => { el.textContent = format(value); },
    });
  }, [value, format]);

  useEffect(() => () => {
    tween.current?.kill();
    tween.current = null;
    if (ref.current && prev.current !== null) ref.current.textContent = format(prev.current);
  }, [format]);

  return ref;
}
