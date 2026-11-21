import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * A boundary rule that never fires passes every check and protects nothing, which is what two of
 * them did: they matched a path, and a workspace import is reported by its package name. So each
 * case plants the import the rule forbids, runs the app's own `depcruise`, and expects the rule's
 * name in the output. The file is removed afterwards, whatever happened.
 */
const ROOT = new URL('..', import.meta.url).pathname;

function cruise(app) {
  try {
    execFileSync('pnpm', ['exec', 'depcruise', 'src', '--config', '.dependency-cruiser.cjs'], {
      cwd: `${ROOT}apps/${app}`,
      encoding: 'utf8',
      stdio: 'pipe',
    });

    return '';
  } catch (error) {
    return `${error.stdout ?? ''}${error.stderr ?? ''}`;
  }
}

/** The repository's own cruise, across every app and package, as `pnpm boundaries` runs it. */
function cruiseRoot() {
  try {
    execFileSync('pnpm', ['boundaries'], { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' });

    return '';
  } catch (error) {
    return `${error.stdout ?? ''}${error.stderr ?? ''}`;
  }
}

/** Adds `line` to the end of `file` for the length of `run`, then puts the file back. */
function withAppended(file, line, run) {
  const backup = `${file}.boundary-test-backup`;

  copyFileSync(file, backup);

  try {
    writeFileSync(file, `${readFileSync(backup, 'utf8')}\n${line}\n`);

    return run();
  } finally {
    copyFileSync(backup, file);
    rmSync(backup);
  }
}

test('the storefront refuses a price worked out in checkout', () => {
  const probe = `${ROOT}apps/web/src/components/checkout/zz-boundary-probe.ts`;

  writeFileSync(
    probe,
    "import { calculatePrice } from '@mela/pricing';\n\nexport const probe = calculatePrice;\n",
  );

  try {
    assert.match(cruise('web'), /a-buyer-is-never-quoted-here/);
  } finally {
    rmSync(probe);
  }
});

test('the storefront still passes without the planted import', () => {
  assert.equal(cruise('web'), '');
});

test('the door’s rules refuse the API client', () => {
  const output = withAppended(
    `${ROOT}packages/door-core/src/door-state.ts`,
    "import { checkinControllerScan } from '@mela/api-client';\nvoid checkinControllerScan;",
    () => cruiseRoot(),
  );

  assert.match(output, /door-rules-stay-offline/);
});

test('the door’s rules still pass without the planted import', () => {
  assert.equal(cruiseRoot(), '');
});

test('the door app still passes without the planted import', () => {
  assert.equal(cruise('door'), '');
});
