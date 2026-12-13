import { OpenRuviaButton } from './OpenRuviaButton';

/** F · Closing. */
export function ClosingCta() {
  return (
    <section className="close" aria-labelledby="cl-h">
      <div className="wrap">
        <h2 className="h2" id="cl-h">Small decisions.<br />Meaningful progress.</h2>
        <OpenRuviaButton />
      </div>
    </section>
  );
}
