// Workspace navigation button (.navb / bottom-bar button). V2.1 used buttons, so the approved CSS targets
// buttons; each one navigates with the router, which keeps browser back/forward and deep links working.
import { useNavigate } from 'react-router';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/icons';

interface NavItemProps {
  to: string;
  label: string;
  icon: IconName;
  active: boolean;
  /** Bottom-bar variant: short label under the icon. The accessible name starts with that visible word and adds
   *  the full screen name (e.g. "Goals, Savings Studio"), so voice-control users can say what they see (WCAG 2.5.3). */
  short?: string;
}

export function NavItem({ to, label, icon, active, short }: NavItemProps) {
  const navigate = useNavigate();
  if (short !== undefined) {
    return (
      <button className={active ? 'on' : ''} onClick={() => navigate(to)} aria-current={active ? 'page' : undefined} aria-label={short === label ? label : `${short}, ${label}`}>
        <Icon name={icon} size={20} /><span>{short}</span>
      </button>
    );
  }
  return (
    <button className={'navb' + (active ? ' on' : '')} onClick={() => navigate(to)} aria-current={active ? 'page' : undefined} title={label}>
      <Icon name={icon} /><span className="lbl">{label}</span>
    </button>
  );
}
