// Runs the untouched V2.1 test files from reference/approved-v2.1 exactly as the prototype README documents.
// The journey harness drives the prototype's own page logic with a stubbed DCLogic runtime and a mocked
// localStorage in Node. It is a logic-level check of the reference prototype, not a browser test and not a
// test of the migrated React app.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const dir = fileURLToPath(new URL('../../reference/approved-v2.1/ruvia-v2-source/', import.meta.url));
const run = (file: string) => execFileSync(process.execPath, [file], { cwd: dir, encoding: 'utf8' });

test('reference: 9 finance-engine tests pass', () => {
  const out = run('tests/finance-engine.test.js');
  expect(out.match(/^ok /gm)).toHaveLength(9);
  expect(out).toContain('9 passed');
});

test('reference: 15 journey checks pass', () => {
  const out = run('tests/journey.test.js');
  expect(out.match(/^PASS /gm)).toHaveLength(15);
  expect(out).toContain('15 journey steps passed');
}, 30000); // the prototype's 6–9 s toast timers keep the Node process alive after the last check
