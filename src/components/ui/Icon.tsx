import { IC, type IconName } from './icons';

interface IconProps {
  name?: IconName;
  /** A raw path, for icons that are not in the workspace set (landing theme icons). */
  d?: string;
  size?: number;
  strokeWidth?: number;
  stroke?: string;
  square?: boolean;
  /** stroke-linejoin="round" (V2.1 category, edit and delete icons). */
  round?: boolean;
  className?: string;
}

/** Stroked 24×24 icon, matching the V2.1 inline SVG markup. Always decorative (aria-hidden). */
export function Icon({ name, d, size = 18, strokeWidth = 1.6, stroke = 'currentColor', square = true, round, className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap={square ? 'square' : undefined} strokeLinejoin={round ? 'round' : undefined} aria-hidden="true">
      <path d={d ?? (name ? IC[name] : '')} />
    </svg>
  );
}
