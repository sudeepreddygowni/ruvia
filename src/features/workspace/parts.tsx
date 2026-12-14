// Pieces repeated across workspace screens in the V2.1 template: the record row button and the
// Rupee Path goal graphic (Overview card and Savings Studio).
import type { CSSProperties } from 'react';
import { Icon } from '../../components/ui/Icon';
import type { GoalView, TxView } from './viewModels';

/** One record as a row button (.row): opens the detail drawer. */
export function TxRow({ t, onOpen, withSample }: { t: TxView; onOpen: () => void; withSample?: boolean }) {
  return (
    <button className={t.rowCls} onClick={onOpen} aria-label={t.aria}>
      <span className={t.iconCls}><Icon name={t.icon} size={16} round /></span>
      <span style={{ minWidth: 0 }}><span className="d">{t.title}{withSample && t.sample && <span className="smp">SAMPLE</span>}</span><span className="m">{t.category} · {t.dateText}</span></span>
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
