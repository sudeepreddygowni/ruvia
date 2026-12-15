// Overview (/app): V2.1 OVERVIEW section. Money summary with GSAP counters, spending by category (donut),
// savings goal, smart alerts and recent activity. Every value comes from useLedger(); nothing is stored.
import { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { useCounter } from './useCounter';
import { COUNTER_FORMAT, alertsView, categoryView, goalView, overviewView, txView } from './viewModels';
import { PageHeader } from './PageHeader';
import { GoalPath, SampleNotice, TxRow } from './parts';
import { useWorkspaceUI } from './workspaceUi';

export function OverviewScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const { summary: sum, goalState: gs, weekly: wk, sorted } = ledger.derived;
  const [hot, setHot] = useState<string | null>(null);
  const ov = overviewView(ledger.txs, sum, gs, ledger.goal);
  const cv = categoryView(sum, hot);
  const g = goalView(ledger.goal, gs, sum.balance);
  const alerts = alertsView(sum, gs, ledger.goal, wk);
  const balRef = useCounter(sum.balance, COUNTER_FORMAT.bal);
  const incRef = useCounter(sum.income, COUNTER_FORMAT.inc);
  const expRef = useCounter(sum.expense, COUNTER_FORMAT.exp);
  const noTx = ledger.txs.length === 0;
  const unhover = () => setHot(null);

  return (
    <>
      <PageHeader title="Your overview" sub="Understand your money at a glance." acts={<span className="mono mut">Scope: all recorded transactions</span>} />
      <section className="sm" aria-label="Money summary">
        <div className="bal">
          <svg className="rp" viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
            <path d="M-10 210 C 90 200, 130 110, 220 120 S 340 50, 410 22" fill="none" stroke="var(--line)" strokeWidth="1"></path>
            <path d="M-10 230 C 110 210, 160 150, 250 150 S 350 90, 410 80" fill="none" stroke="var(--line)" strokeWidth="1"></path>
            <path d="M-10 210 C 90 200, 130 110, 220 120 S 340 50, 410 22" fill="none" stroke="var(--brand-fill)" strokeWidth="2" pathLength={100} strokeDasharray={ov.balDash} style={{ transition: 'stroke-dasharray .7s cubic-bezier(.2,.8,.1,1)' }}></path>
            <rect x="398" y="16" width="10" height="10" fill="#FF952E"></rect>
          </svg>
          <small>Available balance</small>
          <b className={ov.balCls} data-testid="balance"><span ref={balRef} aria-hidden="true"></span><span className="sr-only">{ov.balText}</span></b>
          {ov.balNeg && <p className="note">You've recorded more spending than income. Shown exactly, not hidden.</p>}
        </div>
        <div><small><Icon name="in" size={14} stroke="var(--inc)" strokeWidth={2} />Money received</small><b className="num" data-testid="income"><span ref={incRef} aria-hidden="true"></span><span className="sr-only">{ov.incText}</span></b><p className="sub">{ov.incCount}</p></div>
        <div><small><Icon name="out" size={14} strokeWidth={2} />Money spent</small><b className="num" data-testid="expense"><span ref={expRef} aria-hidden="true"></span><span className="sr-only">{ov.expText}</span></b><p className="sub">{ov.expCount}</p></div>
      </section>
      <SampleNotice />
      <div className="qa">
        <button className="btn" onClick={ui.openAdd}><Icon name="plus" size={16} strokeWidth={1.8} square={false} />Add transaction</button>
        <button className="btn g" onClick={() => ui.go('/app/capture')}><Icon name="upload" size={16} />Import statement</button>
        {noTx && <button className="btn s" onClick={ui.loadSample}>Load sample data</button>}
      </div>
      <div className="ov">
        <section className="card" aria-labelledby="h-chart">
          <div className="ch"><h2 id="h-chart">Where your money goes</h2><span className="mono mut">Expenses by category</span></div>
          {sum.expense === 0 && <div className="empty"><h3>No spending recorded yet</h3><p>Add an expense and this shows which categories take the biggest share.</p></div>}
          {sum.expense > 0 && (
            <>
              <div className="donut-row">
                <div className="donut">
                  <svg viewBox="0 0 176 176" width="176" height="176" role="img" aria-label={cv.chartSummary}>
                    <circle cx="88" cy="88" r="68" fill="none" stroke="var(--track)" strokeWidth="20"></circle>
                    {cv.segs.map((s) => (
                      <circle key={s.name} className="seg" cx="88" cy="88" r="68" fill="none" stroke={s.color} strokeWidth={s.w} strokeDasharray={s.dash} strokeDashoffset={s.off}
                        transform="rotate(-90 88 88)" opacity={s.op} onMouseEnter={() => setHot(s.name)} onMouseLeave={unhover} onClick={() => ui.goCategory(s.name)}></circle>
                    ))}
                  </svg>
                  <div className="donut-c"><small>{cv.center.label}</small><b className="num">{cv.center.amt}</b><small className="num">{cv.center.sub}</small></div>
                </div>
                <ul className="legend">
                  {cv.cats.map((c) => (
                    <li key={c.name}><button className={c.cls} onMouseEnter={() => setHot(c.name)} onMouseLeave={unhover} onFocus={() => setHot(c.name)} onBlur={unhover} onClick={() => ui.goCategory(c.name)} aria-label={c.aria}>
                      <span className="sw" style={{ background: c.color }}></span><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>{' '}<span className="num" style={{ fontWeight: 600 }}>{c.amtText}</span>{' '}<span className="num pct">{c.pctText}</span>
                    </button></li>
                  ))}
                </ul>
              </div>
              {cv.roundNote && <p className="mono mut" style={{ marginTop: '12px' }}>{cv.roundNote}</p>}
              <p className="mono mut" style={{ marginTop: '12px' }}>Select a category to open its transactions.</p>
            </>
          )}
        </section>

        <section className="card" aria-labelledby="h-goal">
          <div className="ch"><h2 id="h-goal">Savings goal</h2>{g && <button className="lnk" onClick={() => ui.go('/app/savings')}>Open Savings Studio<Icon className="arw" name="arrow" size={14} strokeWidth={2} square={false} /></button>}</div>
          {!g && <div className="empty"><h3>No savings goal yet</h3><p>Pick something you want and a date. RUVIA works out how much to save each day.</p><div className="acts"><button className="btn" onClick={ui.openGoalNew}>Set a goal</button></div></div>}
          {g && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px' }}>
                <div style={{ minWidth: 0 }}><div style={{ fontSize: '20px', fontWeight: 500, letterSpacing: '-.02em' }}>{g.name}{ledger.derived.sampleGoal && <span className="smp">SAMPLE</span>}</div><div className="mono mut">Target {g.targetText} · by {g.dateText}</div></div>
                <div className="num" style={{ fontSize: '40px', fontWeight: 500, letterSpacing: '-.04em', lineHeight: 1 }} data-testid="goal-pct">{g.pctText}</div>
              </div>
              <GoalPath g={g} height={150} stroke={8} labels={false} style={{ marginTop: '8px' }} />
              <div role="progressbar" aria-label="Savings goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.pctRound} aria-valuetext={g.ariaText} className="sr-only"></div>
              <div className="kv">
                <div><small>Saved</small><b className="num">{g.savedText}</b></div>
                <div><small>Remaining</small><b className="num">{g.remainingText}</b></div>
                <div><small>Days left</small><b className="num">{g.daysText}</b></div>
                <div><small>Per day</small><b className="num">{g.dailyText}</b></div>
              </div>
              {g.stateMsgShow && <div className={g.stateCls} style={{ marginTop: '14px' }}><b>{g.stateTitle}</b><span>{g.stateMsg}</span></div>}
            </>
          )}
        </section>

        <section className="card" aria-labelledby="h-al">
          <div className="ch"><h2 id="h-al">Smart alerts</h2><button className="lnk" onClick={() => ui.go('/app/insights')}>How they're calculated<Icon className="arw" name="arrow" size={14} strokeWidth={2} square={false} /></button></div>
          <div className="alerts" aria-live="polite" data-testid="alerts">
            {alerts.map((a) => <div className="al" key={a.kind}><span className={a.tagCls}>{a.kind}</span><div><p>{a.text}</p><p className="basis">{a.basis}</p></div></div>)}
          </div>
        </section>

        <section className="card" aria-labelledby="h-rec">
          <div className="ch"><h2 id="h-rec">Recent activity</h2>{!noTx && <button className="lnk" onClick={ui.goTxAll}>View all<Icon className="arw" name="arrow" size={14} strokeWidth={2} square={false} /></button>}</div>
          {noTx && <div className="empty"><h3>Your Rupee Path starts here</h3><p>Record the money you receive and spend, starting with your pocket money. Or explore first with 13 fictional sample records: they are labelled SAMPLE and “Remove sample data” takes them out again in one step.</p><div className="acts"><button className="btn" onClick={ui.openAdd}>Add your first transaction</button><button className="btn g" onClick={ui.loadSample}>Load sample data</button></div></div>}
          <div className="rows">
            {sorted.slice(0, 5).map((t) => <TxRow key={t.id} t={txView(t, ui.newId)} onOpen={() => ui.openDetail(t.id)} withSample />)}
          </div>
        </section>
      </div>
    </>
  );
}

