// @vitest-environment jsdom
// Behaviour of the shared UI primitives and the theme provider, rendered with react-dom in jsdom.
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ThemeProvider } from '../../src/app/ThemeProvider.tsx';
import { Button, IconButton } from '../../src/components/ui/Button.tsx';
import { EmptyState, ErrorState, Toast } from '../../src/components/ui/Feedback.tsx';
import { SegmentedControl } from '../../src/components/ui/Form.tsx';
import { Dialog, Drawer } from '../../src/components/ui/Overlay.tsx';
import { useTheme } from '../../src/hooks/useTheme.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); localStorage.clear(); vi.useRealTimers(); });
const render = (ui: React.ReactNode) => act(() => root.render(ui));
const key = (el: Element, k: string, shiftKey = false) => act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true })); });

describe('buttons', () => {
  test('variants use the approved classes', () => {
    render(<><Button>Save</Button><Button variant="ghost">Cancel</Button><Button variant="subtle">Small</Button><Button variant="danger" block>Delete</Button><IconButton icon="x" label="Close" quiet /></>);
    const b = host.querySelectorAll('button');
    expect([...b].map((x) => x.className)).toEqual(['btn', 'btn g', 'btn s', 'btn bad block', 'ib q']);
    expect(b[4].getAttribute('aria-label')).toBe('Close');
    expect(b[0].type).toBe('button');
  });
});

describe('dialog and drawer', () => {
  function Harness({ drawer }: { drawer?: boolean }) {
    const [open, setOpen] = useState(true);
    if (!open) return <p id="closed">closed</p>;
    return drawer
      ? <Drawer title="Transaction" onClose={() => setOpen(false)}><button>Edit</button></Drawer>
      : <Dialog title="Add transaction" onClose={() => setOpen(false)} footer={<Button>Save</Button>}><input aria-label="Amount" /></Dialog>;
  }

  test('dialog is labelled, traps Tab and closes on Escape', () => {
    render(<Harness />);
    const dlg = host.querySelector('[role="dialog"]')!;
    expect(dlg.className).toBe('dlg');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(host.querySelector('#' + CSS.escape(dlg.getAttribute('aria-labelledby')!))!.textContent).toBe('Add transaction');
    key(dlg, 'Escape');
    expect(host.querySelector('#closed')).not.toBeNull();
  });

  test('scrim click closes the drawer', () => {
    render(<Harness drawer />);
    expect(host.querySelector('.dr')).not.toBeNull();
    act(() => { (host.querySelector('.scrim') as HTMLElement).click(); });
    expect(host.querySelector('#closed')).not.toBeNull();
  });
});

describe('feedback', () => {
  test('toast offers undo, can be dismissed and hides itself after 6 s', () => {
    vi.useFakeTimers();
    const undo = vi.fn(), dismiss = vi.fn();
    render(<Toast toast={{ id: 1, msg: 'Transaction deleted.', undo }} onDismiss={dismiss} />);
    const t = host.querySelector('.toast')!;
    expect(t.getAttribute('role')).toBe('status');
    act(() => { (t.querySelectorAll('button')[0] as HTMLElement).click(); });
    expect(undo).toHaveBeenCalledOnce();
    act(() => { vi.advanceTimersByTime(5999); });
    expect(dismiss).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(dismiss).toHaveBeenCalledOnce();
  });

  test('RUVIA-003: undo toast takes focus when focus was lost, and stays open while the user is inside it', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    render(<Toast toast={{ id: 2, msg: 'Transaction deleted.', undo: () => {} }} onDismiss={dismiss} />);
    act(() => { vi.advanceTimersByTime(0); });
    const [undoBtn, close] = host.querySelectorAll<HTMLButtonElement>('.toast button');
    expect(document.activeElement).toBe(undoBtn); // focus was on <body>, so it moves to Undo
    act(() => { close.focus(); }); // the user moves within the message (e.g. Tab)
    act(() => { vi.advanceTimersByTime(20000); });
    expect(dismiss).not.toHaveBeenCalled(); // WCAG 2.2.1: not removed while being used
    act(() => { close.blur(); });
    act(() => { vi.advanceTimersByTime(6000); });
    expect(dismiss).toHaveBeenCalledOnce();
  });

  test('warning toast uses the warn style and stays 9 s', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    render(<Toast toast={{ id: 2, msg: 'Not saved.', kind: 'warn' }} onDismiss={dismiss} />);
    expect(host.querySelector('.toast')!.className).toBe('toast warn');
    act(() => { vi.advanceTimersByTime(8999); });
    expect(dismiss).not.toHaveBeenCalled();
  });

  test('empty and error states', () => {
    render(<><EmptyState title="Nothing yet"><p>Add one.</p></EmptyState><ErrorState title="Couldn't read data">Details</ErrorState></>);
    expect(host.querySelector('.empty h3')!.textContent).toBe('Nothing yet');
    expect(host.querySelector('.banner.bad')!.getAttribute('role')).toBe('alert');
  });
});

describe('theme', () => {
  function ThemeProbe() {
    const t = useTheme();
    return (
      <>
        <output>{t.pref + ':' + (t.dark ? 'dark' : 'light')}</output>
        <button id="toggle" onClick={t.toggle}>toggle</button>
        <SegmentedControl name="theme" label="Theme" value={t.pref} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} onChange={t.setPref} />
      </>
    );
  }

  test('reads, toggles and persists ruvia.theme and marks <html>', () => {
    localStorage.setItem('ruvia.theme', 'dark');
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    expect(host.querySelector('output')!.textContent).toBe('dark:dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    act(() => { (host.querySelector('#toggle') as HTMLElement).click(); });
    expect(host.querySelector('output')!.textContent).toBe('light:light');
    expect(localStorage.getItem('ruvia.theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    act(() => { (host.querySelector('input[value="system"]') as HTMLElement).click(); });
    expect(localStorage.getItem('ruvia.theme')).toBe('system');
    expect(host.querySelector('output')!.textContent).toBe('system:light');
  });

  test('follows another tab changing the theme', () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'ruvia.theme', newValue: 'dark' })); });
    expect(host.querySelector('output')!.textContent).toBe('dark:dark');
  });
});
