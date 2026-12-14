// Toast, empty state and error state on the approved .toast / .empty / .banner classes.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion, riseIn } from '../../hooks/useReducedMotion';
import { Icon } from './Icon';

export interface ToastMessage {
  id: number;
  msg: string;
  kind?: 'ok' | 'warn';
  undo?: () => void;
}

interface ToastProps {
  toast: ToastMessage;
  onDismiss: () => void;
  /** V2.1: 6 s for confirmations, 9 s for warnings. */
  duration?: number;
}

export function Toast({ toast, onDismiss, duration }: ToastProps) {
  const ref = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  useEffect(() => { dismiss.current = onDismiss; });
  useLayoutEffect(() => {
    if (!ref.current || prefersReducedMotion()) return;
    const tw = riseIn(ref.current, 12, 0.22);
    return () => { tw.kill(); };
  }, [toast.id]);
  // RUVIA-003 (WCAG 2.2.1, 2.4.3): while keyboard focus is inside the message it stays open; it closes on its
  // usual timer once focus leaves. If an action left focus nowhere (the deleted row's button is gone), focus
  // moves to Undo, so keyboard and screen-reader users can undo with one key.
  // Focus moved here by RUVIA itself does not hold the message open, so it still hides on its usual timer. If focus
  // is inside the message when it goes away, it moves to the main content rather than being lost.
  const [hold, setHold] = useState(false);
  const undoRef = useRef<HTMLButtonElement>(null);
  const autoFocused = useRef(false);
  useEffect(() => {
    if (!toast.undo) return;
    const t = window.setTimeout(() => {
      const a = document.activeElement;
      if (!a || a === document.body) { autoFocused.current = true; undoRef.current?.focus(); }
    }, 0);
    return () => window.clearTimeout(t);
  }, [toast.id, toast.undo]);
  useLayoutEffect(() => {
    const box = ref.current;
    return () => {
      if (!box?.contains(document.activeElement)) return;
      queueMicrotask(() => {
        const a = document.activeElement;
        const main = document.getElementById('rv-main');
        if ((a && a !== document.body) || !main) return;
        main.setAttribute('tabindex', '-1'); // focusable only for this move (see SkipLink.tsx for why)
        main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
        main.focus({ preventScroll: true });
      });
    };
  }, [toast.id]);
  useEffect(() => {
    if (hold) return;
    const t = window.setTimeout(() => dismiss.current(), duration ?? (toast.kind === 'warn' ? 9000 : 6000));
    return () => window.clearTimeout(t);
  }, [toast.id, toast.kind, duration, hold]);
  return (
    <div className={'toast' + (toast.kind === 'warn' ? ' warn' : '')} role="status" ref={ref}
      onFocus={() => { if (autoFocused.current) autoFocused.current = false; else setHold(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false); }}>
      <span>{toast.msg}</span>
      {toast.undo && <button ref={undoRef} onClick={toast.undo}>Undo</button>}
      <button onClick={onDismiss} aria-label="Dismiss"><Icon name="x" size={14} strokeWidth={2} square={false} /></button>
    </div>
  );
}

interface StateProps {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}

/** Dashed empty-state panel (.empty). */
export function EmptyState({ title, children, actions }: StateProps) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
      {actions && <div className="acts">{actions}</div>}
    </div>
  );
}

/** Error banner (.banner.bad) announced to assistive technology. */
export function ErrorState({ title, children, actions }: StateProps) {
  return (
    <div className="banner bad" role="alert">
      <b>{title}</b>
      {children && <span>{children}</span>}
      {actions && <div className="acts">{actions}</div>}
    </div>
  );
}
