// Toast, empty state and error state on the approved .toast / .empty / .banner classes.
import { gsap } from 'gsap';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { prefersReducedMotion } from '../../hooks/useReducedMotion';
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
    const tw = gsap.fromTo(ref.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' });
    return () => { tw.kill(); };
  }, [toast.id]);
  useEffect(() => {
    const t = window.setTimeout(() => dismiss.current(), duration ?? (toast.kind === 'warn' ? 9000 : 6000));
    return () => window.clearTimeout(t);
  }, [toast.id, toast.kind, duration]);
  return (
    <div className={'toast' + (toast.kind === 'warn' ? ' warn' : '')} role="status" ref={ref}>
      <span>{toast.msg}</span>
      {toast.undo && <button onClick={toast.undo}>Undo</button>}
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
