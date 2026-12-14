// Pieces repeated across workspace screens in the V2.1 template: the record row button and the
// Rupee Path goal graphic (Overview card and Savings Studio).
import type { CSSProperties } from 'react';
import { Icon } from '../../components/ui/Icon';
import type { GoalView, TxView } from './viewModels';

/** One record as a row button (.row): opens the detail drawer. */
export function TxRow({ t, onOpen, withSample }: { t: TxView; onOpen: () => void; withSample?: boolean }) {
  const sample = withSample && t.sample;
  // RUVIA-003 (WCAG 2.5.3 Label in Name): the name follows the visible text in order (title, SAMPLE, category, date,
  // amount) and then says which way the money went. Previously it skipped the category and the SAMPLE tag.
  const label = `${t.title}${sample ? ', sample' : ''}, ${t.category}, ${t.dateText}, ${t.amtText} (${t.typeText.toLowerCase()})`;
  return (
    <button className={t.rowCls} onClick={onOpen} aria-label={label}>
      <span className={t.iconCls}><Icon name={t.icon} size={16} round /></span>{' '}
      {/* U+200B keeps the title and the SAMPLE tag as separate words for assistive tech without adding visible space. */}
      <span style={{ minWidth: 0 }}><span className="d">{t.title}{sample && <>{'\u200B'}<span className="smp">SAMPLE</span></>}</span>{' '}<span className="m">{t.category} · {t.dateText}</span></span>{' '}
      <span className={t.amtCls}>{t.amtText}</span>
    </button>
  );
}

const PATH = 'M20 130 C 160 130, 200 30, 330 60 S 520 20, 580 20';

/** The Rupee Path: progress along the approved Bézier curve with 0/25/50/75/100 % nodes. Pure SVG, no WebGL. */
export function GoalPath({ g, height, stroke, labels, style }: { g: GoalView; height: number; stroke: number; labels: boolean; style?: CSSProperties }) {
  return (
    <svg className="gp" viewBox={'0 0 600 ' + height} role="img" aria-label={g.ariaText} style={style}>
      <path d={PATH} fill="none" stroke="var(--track)" strokeWidth={stroke}></path>
      <path className="prog" d={PATH} fill="none" stroke="var(--brand-fill)" strokeWidth={stroke} pathLength={100} strokeDasharray={g.dash}></path>
      {g.nodes.map((nd) => (
        <g key={nd.label}>
          <rect x={nd.rx} y={nd.ry} width={nd.s} height={nd.s} fill={nd.fill} stroke={nd.stroke} strokeWidth="2"></rect>
          {labels && <text x={nd.x} y={nd.ty} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono, monospace" fill="var(--dim)">{nd.label}</text>}
        </g>
      ))}
    </svg>
  );
}
