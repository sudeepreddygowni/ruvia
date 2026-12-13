// Dialog and drawer on the approved .scrim / .dlg / .dr classes, with the V2.1 behaviour:
// GSAP entrance, focus moves inside on open and returns on close, Escape closes, Tab is kept inside.
// They render in place (no portal) so they stay inside the .rv design scope.
import { gsap } from 'gsap';
import { useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { prefersReducedMotion } from '../../hooks/useReducedMotion';
import { IconButton } from './Button';

function useModalBehaviour(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useLayoutEffect(() => {
    const el = ref.current;
    const back = document.activeElement as HTMLElement | null;
    let tween: gsap.core.Tween | null = null;
    if (el && !prefersReducedMotion()) tween = gsap.fromTo(el, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out' });
    const t = window.setTimeout(() => { el?.querySelector<HTMLElement>('input,button,select')?.focus(); }, 30);
    return () => {
      window.clearTimeout(t);
      tween?.kill();
      try { back?.focus?.(); } catch { /* element may be gone */ }
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') { e.stopPropagation(); onCloseRef.current(); return; }
    if (e.key === 'Tab' && ref.current) {
      const f = Array.from(ref.current.querySelectorAll<HTMLElement>('button,input,select,a[href],textarea,summary'))
        .filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  return { ref, onKeyDown };
}

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Hide the × button (confirm dialogs in V2.1 had none). */
  noClose?: boolean;
}

/** Centred dialog on desktop; bottom sheet at ≤760px (container query in workspace.css). */
export function Dialog({ title, onClose, children, footer, noClose }: DialogProps) {
  const { ref, onKeyDown } = useModalBehaviour(onClose);
  const titleId = useId();
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} onKeyDown={onKeyDown}>
        <div className="dlg-h">
          <h2 id={titleId}>{title}</h2>
          {!noClose && <IconButton icon="x" label="Close" size={16} onClick={onClose} />}
        </div>
        <div className="dlg-b">{children}</div>
        {footer && <div className="dlg-f">{footer}</div>}
      </div>
    </>
  );
}

interface DrawerProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  closeLabel?: string;
}

/** Right-hand panel (.dr), used in V2.1 for transaction details. */
export function Drawer({ title, onClose, children, closeLabel = 'Close details' }: DrawerProps) {
  const { ref, onKeyDown } = useModalBehaviour(onClose);
  const titleId = useId();
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="dr" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} onKeyDown={onKeyDown}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id={titleId}>{title}</h2>
          <IconButton icon="x" label={closeLabel} size={16} onClick={onClose} />
        </div>
        {children}
      </aside>
    </>
  );
}
