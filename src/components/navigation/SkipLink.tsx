// RUVIA-003 · "Skip to content" link (WCAG 2.4.1), shown only while it has keyboard focus (migration.css .skip).
// The target <main> is made focusable only for the moment focus moves there, then returned to normal. A
// permanent tabindex="-1" on <main> made Safari (which does not focus tapped buttons) focus <main> instead on
// every tap inside it, so dialogs returned focus to <main> rather than to the button that opened them.
import type { MouseEvent } from 'react';

export function SkipLink({ target }: { target: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const main = document.getElementById(target);
    if (!main) return;
    e.preventDefault();
    main.setAttribute('tabindex', '-1');
    main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
    main.focus();
  };
  return <a href={'#' + target} className="sr-only skip" onClick={onClick}>Skip to content</a>;
}
