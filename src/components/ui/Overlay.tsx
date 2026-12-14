// Dialog and drawer on the approved .scrim / .dlg / .dr classes, with the V2.1 behaviour:
// GSAP entrance, focus moves inside on open and returns on close, Escape closes, Tab is kept inside.
// They render in place (no portal) so they stay inside the .rv design scope.
import { useEffect, useId, useLayoutEffect, useRef, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { prefersReducedMotion, riseIn } from '../../hooks/useReducedMotion';
import { IconButton } from './Button';

// Safari/WebKit (macOS and iOS) does not focus a button when it is clicked or tapped, so on opening a dialog
// document.activeElement is <body> and focus could not return to the control that opened it. Remember the last
// control pressed with a pointer and use it when nothing else has focus (RUVIA-003, found by the WebKit run).
let lastPressed: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    lastPressed = (e.target as Element | null)?.closest?.<HTMLElement>('button,a[href],input,select,summary,[tabindex]') ?? null;
  }, true);
}
function openerElement(): HTMLElement | null {
  const a = document.activeElement as HTMLElement | null;
  if (a && a !== document.body) return a;
  return lastPressed?.isConnected ? lastPressed : null;
}

function useModalBehaviour(onClose: () => void, initialFocus?: string) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useLayoutEffect(() => {
    const el = ref.current;
    const back = openerElement();
    let tween: ReturnType<typeof riseIn> | null = null;
    if (el && !prefersReducedMotion()) tween = riseIn(el, 16, 0.26);
    const t = window.setTimeout(() => {
      const target = (initialFocus && el?.querySelector<HTMLElement>(initialFocus)) || el?.querySelector<HTMLElement>('input,button,select');
      target?.focus();
    }, 30);
    return () => {
      window.clearTimeout(t);
      tween?.kill();
      try { back?.focus?.(); } catch { /* element may be gone */ }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- runs once per opening, like V2.1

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
  /**
   * Makes header, body and footer one <form> (display: contents, as in V2.1), so Enter in a field and a
   * type="submit" button both go through this handler.
   */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  /** Selector of the element to focus on open (V2.1 focused the amount field in the transaction form). */
  initialFocus?: string;
}

/** Centred dialog on desktop; bottom sheet at ≤760px (container query in workspace.css). */
export function Dialog({ title, onClose, children, footer, noClose, onSubmit, initialFocus }: DialogProps) {
  const { ref, onKeyDown } = useModalBehaviour(onClose, initialFocus);
  const titleId = useId();
  const inner = (
    <>
      <div className="dlg-h">
        <h2 id={titleId}>{title}</h2>
        {!noClose && <IconButton icon="x" label="Close" size={16} onClick={onClose} />}
      </div>
      <div className="dlg-b">{children}</div>
      {footer && <div className="dlg-f">{footer}</div>}
    </>
  );
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} onKeyDown={onKeyDown}>
        {onSubmit ? <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>{inner}</form> : inner}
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
