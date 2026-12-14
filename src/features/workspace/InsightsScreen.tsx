// Insights (/app/insights): V2.1 INSIGHTS section. Deterministic calculations with the working shown
// (F6 explained): category share, goal gap, daily requirement (date-based) and the weekly comparison.
import { Icon } from '../../components/ui/Icon';
import { useLedger } from '../../hooks/useLedger';
import { fmtDate } from '../../lib/dates/dates';
import { PageHeader } from './PageHeader';
import { categoryView, insightsView } from './viewModels';
import { useWorkspaceUI } from './workspaceUi';

export function InsightsScreen() {
  const ledger = useLedger();
  const ui = useWorkspaceUI();
  const { summary: sum, goalState: gs, weekly: wk } = ledger.derived;
  const ins = insightsView(sum, gs, ledger.goal, wk);
  const { cats } = categoryView(sum, null);
  const hasGoal = !!ledger.goal;

  return (
    <>
      <PageHeader title="Insights" sub="What your records are telling you, with the working shown." />
      <div className="banner"><b>Calculated, not guessed</b><span className="mut">Every finding below is a deterministic calculation from your saved records. No AI model is involved, and nothing here is financial advice.</span></div>
      <div className="ins">
        <section className="card" aria-labelledby="i1" data-testid="insight-share">
          <span className="tag t-brand" id="i1">SPENDING PATTERN</span>
          <h2>{ins.shareLead}</h2>
          {sum.expense > 0 && (
            <>
              <div className="bars">{cats.map((c) => <div className="bar" key={c.name}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span><span className="tr"><span className="fl" style={{ width: c.pctBar + '%', background: c.color }}></span></span><span className="num mono" style={{ textAlign: 'right' }}>{c.pctText}</span></div>)}</div>
              <div className="ask"><span className="qs">Calculation</span><code>{ins.shareCalc}</code></div>
              <div><button className="btn s" onClick={() => { if (ins.topCategory) ui.goCategory(ins.topCategory); }}>Inspect {ins.topName} records<Icon className="arw" name="arrow" size={14} strokeWidth={2} square={false} /></button></div>
            </>
          )}
        </section>
        <section className="card" aria-labelledby="i2">
          <span className="tag t-brand" id="i2">SAVINGS PROGRESS</span>
          <h2>{ins.goalLead}</h2>
          {hasGoal && <div className="ask"><span className="qs">Calculation</span><code>{ins.goalCalc}</code></div>}
          {!hasGoal && <div><button className="btn" onClick={ui.openGoalNew}>Set a goal</button></div>}
        </section>
        <section className="card" aria-labelledby="i3" data-testid="insight-daily">
          <span className="tag t-amb" id="i3">DAILY REQUIREMENT · DATE-BASED</span>
          <h2>{ins.dailyLead}</h2>
          {ins.dailyCalcShow && <div className="ask"><span className="qs">Calculation · today is {fmtDate(ledger.today)}</span><code>{ins.dailyCalc}</code></div>}
        </section>
        <section className="card" aria-labelledby="i4">
          <span className="tag t-brand" id="i4">WEEKLY COMPARISON</span>
          <h2>{ins.weekLead}</h2>
          <div className="wk"><div><span className="mono mut">LAST 7 DAYS · {ins.curRange}</span><div className="num" style={{ fontSize: '22px', fontWeight: 500 }}>{ins.curText}</div></div><div><span className="mono mut">7 DAYS BEFORE · {ins.prevRange}</span><div className="num" style={{ fontSize: '22px', fontWeight: 500 }}>{ins.prevText}</div></div></div>
          <div className="ask"><span className="qs">Calculation</span><code>{ins.weekCalc}</code></div>
        </section>
        <section className="card faq" aria-labelledby="i5" style={{ gridColumn: '1 / -1' }}>
          <div className="ch"><h2 id="i5">Money basics</h2><span className="mono mut">Plain-language explanations</span></div>
          <details><summary>Income<i></i></summary><p>Money that comes to you: pocket money, a birthday gift, a prize. In RUVIA it's recorded as Money in.</p></details>
          <details><summary>Expenses<i></i></summary><p>Money you spend: snacks, travel, a game. Spending isn't bad; knowing where it goes is the point.</p></details>
          <details><summary>Balance<i></i></summary><p>Everything you received minus everything you spent. Below zero means you've recorded more spending than income.</p></details>
          <details><summary>Budgeting<i></i></summary><p>Deciding in advance how much you'll spend on things, so there's money left for what matters most.</p></details>
          <details><summary>Savings<i></i></summary><p>Money you keep instead of spending. Small amounts every day add up faster than most people expect.</p></details>
          <details><summary>Spending categories<i></i></summary><p>Groups like Food and snacks or Travel. They show patterns single transactions hide.</p></details>
          <details><summary>Savings goals<i></i></summary><p>A target amount and a date. What's left divided by the days left tells you how much to put aside each day.</p></details>
        </section>
      </div>
    </>
  );
}
