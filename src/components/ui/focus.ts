// Focus helper shared by the toast and workspace flows (RUVIA-003 pattern, moved here in RUVIA-005C).

/** If keyboard focus was left on nothing (its control is gone or disabled), move it to the main content. */
export function focusMainIfLost() {
  const a = document.activeElement;
  const main = document.getElementById('rv-main');
  if ((a && a !== document.body) || !main) return;
  main.setAttribute('tabindex', '-1'); // focusable only for this move (see SkipLink.tsx for why)
  main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
  main.focus({ preventScroll: true });
}
