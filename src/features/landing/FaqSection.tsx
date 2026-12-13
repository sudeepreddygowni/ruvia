/** Supporting · plain answers (privacy list + FAQ). Native <details>, so it works without JavaScript too. */
export function FaqSection() {
  return (
    <section className="sec" id="faq" aria-labelledby="faq-h">
      <div className="wrap sup">
        <div>
          <h2 className="h2" id="faq-h" style={{ fontSize: 'clamp(32px, 3.6vw, 52px)', marginBottom: '28px' }}>Plain answers.</h2>
          <ul className="plist"><li><b>Stored in your browser.</b> Nothing is sent to a server.</li><li><b>No account.</b> No password, no phone number.</li><li><b>No bank or UPI connection.</b> RUVIA never moves money.</li><li><b>Educational.</b> Not financial advice. Use fictional data.</li></ul>
        </div>
        <div>
          <details><summary>Is RUVIA a bank?<i></i></summary><div className="a">No. It's an educational tracker. It doesn't hold money, issue cards or give financial advice.</div></details>
          <details><summary>Does it connect to UPI?<i></i></summary><div className="a">No. You record entries yourself or import a CSV of fictional transactions.</div></details>
          <details><summary>How is the balance calculated?<i></i></summary><div className="a">Everything recorded as money in, minus everything recorded as money out, in exact paise. A negative balance is shown as it is.</div></details>
          <details><summary>How are the savings alerts worked out?<i></i></summary><div className="a">The amount still needed for your goal, divided by the calendar days left, rounded up to the next rupee. The spending alert divides a category's total by all recorded spending.</div></details>
          <details><summary>Can I edit or delete records?<i></i></summary><div className="a">Yes. Every total, chart and alert updates straight away. Deleting asks first and offers an undo.</div></details>
          <details><summary>What if I clear my browser data?<i></i></summary><div className="a">Your records are removed with it. Download a backup from Settings first, and restore it later.</div></details>
        </div>
      </div>
    </section>
  );
}
