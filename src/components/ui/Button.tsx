// Buttons built on the approved .btn / .ib classes (bottom-to-top fill wipe from the Client Feedback Reconciler).
// Variants map to V2.1 modifiers: primary = .btn, ghost = .btn.g (outline), subtle = .btn.s, danger = .btn.bad.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { btnClass, type ButtonVariant } from './buttonClass';


interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  block?: boolean;
  icon?: IconName;
  /** Trailing arrow that slides on hover (.arw). */
  arrow?: boolean;
  children: ReactNode;
}

export function Button({ variant = 'primary', block, icon, arrow, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={btnClass(variant, { block, className })} {...rest}>
      {icon && <Icon name={icon} size={16} strokeWidth={variant === 'primary' ? 1.8 : 1.6} square={variant !== 'primary'} />}
      {children}
      {arrow && <Icon className="arw" name="arrow" size={16} strokeWidth={2} square={false} />}
    </button>
  );
}

export function ButtonLink({ variant = 'primary', large, className, children, ...rest }: LinkProps & { variant?: ButtonVariant; large?: boolean }) {
  return <Link className={btnClass(variant, { large, className: className as string | undefined })} {...rest}>{children}</Link>;
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  /** Raw path for icons outside the workspace set. */
  d?: string;
  label: string;
  /** Borderless (.ib.q) */
  quiet?: boolean;
  size?: number;
}

/** Square 40×40 icon button (.ib). The label is required: it is the accessible name and the tooltip. */
export function IconButton({ icon, d, label, quiet, size = 18, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} className={'ib' + (quiet ? ' q' : '') + (className ? ' ' + className : '')} aria-label={label} title={label} {...rest}>
      <Icon name={icon} d={d} size={size} />
    </button>
  );
}
