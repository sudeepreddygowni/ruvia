// Savings Studio (/app/savings): V2.1 SAVINGS STUDIO section. Goal (F5: target amount, date, progress),
// the Rupee Path and the "What if?" simulator. The simulator only reads the ledger; its values live in
// workspace UI state and are never saved or added to the history.
import { useLedger } from '../../hooks/useLedger';
import { PageHeader } from './PageHeader';
import { GoalPath } from './parts';
import { SIM_DEFAULT, goalView, simFromRequirement, simView } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

export function SavingsScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const { summary: sum, goalState: gs } = ledger.derived;
  const g = goalView(ledger.goal, gs, sum.balance);
  const sim = simView(ui.sim, ledger.goal, gs);

  return (
    <>
      <PageHeader title="Savings Studio" sub="See how today's choices shape your goal." acts={g ? <><button className="btn g" onClick={ui.openGoalEdit}>Edit goal</button><button className="btn s" onClick={ui.askRemoveGoal}>Remove goal</button></> : <></>} />
      {!g && (
        <div className="empty" style={{ padding: '64px 24px' }}>
          <svg viewBox="0 0 220 70" width="220" height="70" aria-hidden="true"><path d="M8 60 C 70 60, 90 16, 130 24 S 190 10, 212 10" fill="none" stroke="var(--line)" strokeWidth="2" strokeDasharray="4 5"></path><rect x="4" y="56" width="8" height="8" fill="var(--brand-fill)"></rect><rect x="206" y="4" width="12" height="12" fill="#FF952E"></rect></svg>
          <h3>Set a goal to begin</h3><p>Name what you're saving for, how much it costs and when you want it. RUVIA works out the daily amount.</p>
          <div className="acts"><button className="btn" onClick={ui.openGoalNew}>Create a savings goal</button></div>
        </div>
      )}
      {g && sim && (
        <div className="gs">
          <section className="card" aria-labelledby="gs-h" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
              <div><span className="tag t-brand">ACTIVE GOAL</span><h2 id="gs-h" style={{ fontSize: '30px', fontWeight: 500, letterSpacing: '-.035em', marginTop: '10px' }}>{g.name}{ledger.derived.sampleGoal && <span className="smp">SAMPLE</span>}</h2><p className="mono mut">{g.targetText} · by {g.dateText}</p></div>
              <div style={{ textAlign: 'right' }}><div className="big num">{g.pctText}</div><p className="mono mut">{g.pctRawNote}</p></div>
            </div>
            <GoalPath g={g} height={170} stroke={10} labels />
            <div role="progressbar" aria-label="Savings goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.pctRound} aria-valuetext={g.ariaText} className="sr-only"></div>
            <div className="st" data-testid="goal-stats">
              <div><small>Target</small><b className="num">{g.targetText}</b></div>
              <div><small>Balance counted</small><b className="num">{g.savedText}</b></div>
              <div><small>Achieved</small><b className="num">{g.pctText}</b></div>
              <div><small>Remaining</small><b className="num">{g.remainingText}</b></div>
              <div><small>Days remaining</small><b className="num">{g.daysText}</b></div>
              <div><small>Required daily</small><b className="num">{g.dailyText}</b></div>
            </div>
            {g.stateMsgShow && <div className={g.stateCls}><b>{g.stateTitle}</b><span>{g.stateMsg}</span></div>}
            <p className="mono mut">Progress counts your positive available balance towards the goal. RUVIA doesn't move or hold money.</p>
          </section>
          <section className="card" aria-labelledby="sim-h" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="ch" style={{ margin: 0 }}><h2 id="sim-h">What if?</h2><span className="tag t-amb">SIMULATION</span></div>
            <p className="mut" style={{ fontSize: '14px' }}>Try different habits. Nothing here changes your records.</p>
            <div className="fld"><div className="sl"><div className="top"><label htmlFor="sim-d" className="mono mut">SAVE EACH DAY</label><output htmlFor="sim-d" className="num">{sim.dailyText}</output></div><input id="sim-d" className="rng" type="range" min="0" max="500" step="5" value={sim.daily} onChange={(e) => ui.setSim({ ...ui.sim, daily: +e.target.value })} /></div></div>
            <div className="fld"><div className="sl"><div className="top"><label htmlFor="sim-c" className="mono mut">SPEND LESS EACH DAY</label><output htmlFor="sim-c" className="num">{sim.cutText}</output></div><input id="sim-c" className="rng" type="range" min="0" max="300" step="5" value={sim.cut} onChange={(e) => ui.setSim({ ...ui.sim, cut: +e.target.value })} /></div></div>
            <div className="fld"><div className="sl"><div className="top"><label htmlFor="sim-n" className="mono mut">FOR HOW MANY DAYS</label><output htmlFor="sim-n" className="num">{sim.daysText}</output></div><input id="sim-n" className="rng" type="range" min="1" max="120" step="1" value={sim.days} onChange={(e) => ui.setSim({ ...ui.sim, days: +e.target.value })} /></div></div>
            <div className="proj" aria-live="polite">
              <div className="pr"><span className="mut">Projected savings</span><b className="num" style={{ fontSize: '22px', fontWeight: 500 }}>{sim.projText}</b></div>
              <div className="pbar" aria-hidden="true"><div className="cur" style={{ width: sim.curW + '%' }}></div><div className="add" style={{ left: sim.curW + '%', width: sim.addW + '%' }}></div><div className="tg" style={{ left: sim.tgtX + '%' }}></div></div>
              <div className="pr mono mut" style={{ borderTop: '1px solid var(--line)' }}><span>Now {g.savedText}</span><span>Target {g.targetText}</span></div>
              <div className="pr"><span className="mut">{sim.gapLabel}</span><b className={sim.gapCls}>{sim.gapText}</b></div>
              <div className="pr"><span className="mut">Days to target at this pace</span><b className="num">{sim.reachText}</b></div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button className="btn s" onClick={() => { const s = simFromRequirement(gs); if (s) ui.setSim(s); }}>Use required {g.dailyShort}</button>
              <button className="btn s" onClick={() => ui.setSim(SIM_DEFAULT)}>Reset</button>
            </div>
            <p className="mono mut">Assumes the chosen amount every day, no extra withdrawals and no other money received. Hypothetical, not a prediction.</p>
          </section>
        </div>
      )}
    </>
  );
}
