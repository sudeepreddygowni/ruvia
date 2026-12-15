// Pieces repeated across workspace screens in the V2.1 template: the record row button and the
// Rupee Path goal graphic (Overview card and Savings Studio).
import type { CSSProperties } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { sampleNotice, type GoalView, type TxView } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

/** One record as a row button (.row): opens the detail drawer. RUVIA-005E: in selection mode it is a checkbox row. */
export function TxRow({ t, onOpen, withSample, select }: { t: TxView; onOpen: () => void; withSample?: boolean; select?: { checked: boolean; onToggle: () => void } }) {
  const sample = withSample && t.sample;
  // RUVIA-003 (WCAG 2.5.3 Label in Name): the name follows the visible text in order (title, SAMPLE, category, date,
  // amount) and then says which way the money went. Previously it skipped the category and the SAMPLE tag.
  const label = `${t.title}${sample ? ', sample' : ''}, ${t.category}, ${t.dateText}, ${t.amtText} (${t.typeText.toLowerCase()})`;
  if (select) {
    // The whole row is the checkbox's label, so a tap anywhere on it selects; the checkbox takes the icon's place.
    return (
      <label className={t.rowCls + ' sel'}>
        <input type="checkbox" className="ck" checked={select.checked} onChange={select.onToggle} aria-label={'Select ' + label} />{' '}
        <span style={{ minWidth: 0 }}><span className="d">{t.title}{sample && <>{'\u200B'}<span className="smp">SAMPLE</span></>}</span>{' '}<span className="m">{t.category} · {t.dateText}</span></span>{' '}
        <span className={t.amtCls}>{t.amtText}</span>
      </label>
    );
  }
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

/**
 * RUVIA-005C: compact notice shown near the totals while fictional sample data is part of the ledger, with the
 * shared "Remove sample data" action. Uses the approved .banner (neutral line border) and .btn.s; it announces
 * itself politely when it appears or its counts change. `showOnly` adds a link to list the sample records.
 */
export function SampleNotice({ showOnly }: { showOnly?: boolean }) {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const n = sampleNotice(ledger.derived.samples);
  return (
    <div role="status" aria-live="polite" data-testid="sample-notice">
      {n && (
        <div className="banner" style={{ marginBottom: '20px' }}>
          <b>{n.title}<span className="smp">SAMPLE</span></b>
          <span>{n.text}</span>
          <div className="acts">
            <button className="btn s" onClick={ui.askRemoveSamples}>Remove sample data</button>
            {showOnly && ledger.derived.samples.samples > 0 && (['own', 'sample', 'all'] as const).filter((v) => v !== ui.filters.source).map((v) => (
              <button key={v} className="btn s" onClick={() => ui.setFilter({ source: v })}>{{ own: 'Show only my records', sample: 'Show only samples', all: 'Show all records' }[v]}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
