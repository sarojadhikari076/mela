#!/usr/bin/env node
/**
 * The release gate in one command (decision 800): `pnpm check`, `pnpm coverage`,
 * `pnpm test:one-connection`, `pnpm build` and `pnpm test:e2e`, in that order, stopping at the
 * first that fails. With CI off (decision 614) this is what stands between a commit and
 * production, so on success it stamps the commit, and `pnpm release` refuses a commit with no
 * stamp. `test:one-connection` runs the integration suite on a one-connection pool, so a request
 * that reads on a second connection while its transaction holds one fails rather than waiting
 * (decision 1055).
 *
 * It refuses a dirty tree, since the stamp names a commit and the gate would have tested more, and
 * a `pnpm dev` running from this checkout, since `check` and `build` rebuild `apps/api` under it.
 * One running from another checkout, such as the owner's beside a worktree (decision 462), builds
 * its own `apps/api`, so the gate runs beside it (decision 915).
 *
 * **A step that passed on the same inputs is not run again** (decision 1102). Each step's inputs
 * are the commit's files less those it cannot read (`STEP_IGNORES`), hashed from git's own record
 * of them, and a pass is kept under that hash. So a gate stopped by one failure carries on from the
 * failing step, and a commit that only changes docs, or only the dashboard, re-runs only what those
 * reach. `pnpm gate --fresh` runs every step regardless.
 *
 * It runs Turborepo at half the machine's cores (`TURBO_CONCURRENCY`), because it shares the Mac
 * with `pnpm dev`, Metro and other sessions, and twenty tasks at once made browser component tests
 * time out. The browser suite retries a failure once (`scripts/e2e.sh`), and the gate names every
 * test that passed only on its retry, here and in `mela-gate/flaky.log`, so a flake costs seconds
 * and is still seen.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The gate's steps, in the order they run: the fast, broad ones first. */
export const GATE_STEPS = ['check', 'coverage', 'test:one-connection', 'build', 'test:e2e'];

/** Read by people, not by any step. */
const DOCS = ['docs/'];
/** The phones' apps and their kit, which no web app, API or browser test imports. */
const PHONES = ['apps/mobile/', 'apps/business/', 'packages/native/', 'packages/config/expo/'];
/** What only the three web apps read. The API and the packages it tests import none of them. */
const WEB_ONLY = [
  'apps/web/',
  'apps/dashboard/',
  'apps/door/',
  'packages/ui/',
  'packages/api-client/',
];

/**
 * What each step cannot read, as path prefixes. Everything else in the commit is its input, so a
 * new file counts until it is listed here, and leaving something off only costs a re-run. `check`
 * reads everything: it formats the docs and checks the README against the tree.
 */
export const STEP_IGNORES = {
  check: [],
  coverage: [...DOCS, ...PHONES, ...WEB_ONLY],
  'test:one-connection': [...DOCS, ...PHONES, ...WEB_ONLY],
  build: [...DOCS],
  'test:e2e': [...DOCS, ...PHONES],
};

/**
 * One step's inputs as a hash: each file's path and git's hash of its content, less the ignored
 * ones, salted with the step and the Node version. `entries` is `git ls-tree -r -z HEAD`, split.
 */
export function inputsKey(entries, ignores, salt) {
  const hash = createHash('sha256').update(salt);

  for (const entry of entries) {
    const path = entry.slice(entry.indexOf('\t') + 1);

    if (!ignores.some((prefix) => path.startsWith(prefix))) {
      hash.update(`${entry}\n`);
    }
  }

  return hash.digest('hex').slice(0, 32);
}

/** Where a step's pass on one set of inputs is kept, beside the stamps. */
export function passPath(gitCommonDir, step, key) {
  return join(gitCommonDir, 'mela-gate', 'passes', `${step.replace(':', '-')}-${key}`);
}

/**
 * The tests that failed and then passed on their retry, from one Playwright JSON report, as
 * "[project] file:line › describe › test".
 */
export function flakyTests(report) {
  const found = [];

  const walk = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        if (test.status === 'flaky') {
          const path = [...titles, spec.title].join(' › ');

          found.push(`[${test.projectName}] ${spec.file}:${String(spec.line)} › ${path}`);
        }
      }
    }

    for (const describe of suite.suites ?? []) {
      walk(describe, [...titles, describe.title]);
    }
  };

  // The top suites are files, whose path each spec carries; the ones under them are `describe`s.
  for (const file of report.suites ?? []) {
    walk(file, []);
  }

  return found;
}

/** The dev stack's API port, where a `pnpm dev` the gate would break answers. */
const DEV_API_PORT = 4000;

/** Where the stamp for a commit lives, under the repository's shared git directory. */
export function stampPath(gitCommonDir, sha) {
  return join(gitCommonDir, 'mela-gate', sha);
}

export function isStamped(gitCommonDir, sha) {
  return existsSync(stampPath(gitCommonDir, sha));
}

/**
 * Whether a dev stack answering on the API port is this checkout's: one from another checkout
 * keeps its own `apps/api`, and one the gate can't place counts as this checkout's.
 */
export function isDevHere({ listening, devCheckout, checkout }) {
  return listening && (devCheckout === undefined || devCheckout === checkout);
}

/** Why the gate can't run here, or undefined when it can. */
export function whyNoGate({ dirty, devRunning }) {
  if (dirty) {
    return 'The working tree has changes. The stamp names a commit, so commit or stash them first';
  }

  if (devRunning) {
    return 'pnpm dev is running. check and build rebuild apps/api under it, so stop it first';
  }

  return undefined;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function isListening(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });

    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

/** The checkout whose process listens on `port`, from its working directory, if `lsof` can say. */
function checkoutListeningOn(port) {
  try {
    const [pid] = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], {
      encoding: 'utf8',
    }).split('\n');
    const cwd = execFileSync('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn'], { encoding: 'utf8' })
      .split('\n')
      .find((line) => line.startsWith('n'))
      ?.slice(1);

    return cwd === undefined ? undefined : git('-C', cwd, 'rev-parse', '--show-toplevel');
  } catch {
    return undefined;
  }
}

const minutes = (ms) => `${(ms / 60_000).toFixed(1)} min`;

/** What the browser suite's reports say passed only on a retry, from every app's report. */
function flakyIn(reportDir) {
  return readdirSync(reportDir)
    .filter((name) => name.endsWith('.json'))
    .flatMap((name) => flakyTests(JSON.parse(readFileSync(join(reportDir, name), 'utf8'))));
}

async function main() {
  process.chdir(fileURLToPath(new URL('..', import.meta.url)));

  const isFresh = process.argv.includes('--fresh');
  const sha = git('rev-parse', 'HEAD');
  const checkout = git('rev-parse', '--show-toplevel');
  const gitCommonDir = git('rev-parse', '--path-format=absolute', '--git-common-dir');
  const listening = await isListening(DEV_API_PORT);
  const devCheckout = listening ? checkoutListeningOn(DEV_API_PORT) : undefined;
  const reason = whyNoGate({
    dirty: git('status', '--porcelain') !== '',
    devRunning: isDevHere({ listening, devCheckout, checkout }),
  });

  if (reason) {
    throw new Error(reason);
  }

  if (listening) {
    console.log(`pnpm dev is running from ${devCheckout}, not here, so the gate runs beside it.`);
  }

  const entries = execFileSync('git', ['ls-tree', '-r', '-z', 'HEAD'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  const reportDir = mkdtempSync(join(tmpdir(), 'mela-gate-'));
  const env = {
    ...process.env,
    TURBO_CONCURRENCY: process.env.TURBO_CONCURRENCY ?? '50%',
    E2E_REPORT_DIR: reportDir,
  };
  const started = Date.now();
  const flaky = [];

  for (const step of GATE_STEPS) {
    const pass = passPath(
      gitCommonDir,
      step,
      inputsKey(entries, STEP_IGNORES[step], `${step}\n${process.version}\n`),
    );

    if (!isFresh && existsSync(pass)) {
      const [when = ''] = readFileSync(pass, 'utf8').trim().split(' ').slice(1);

      console.log(`\n── pnpm ${step} passed on these same inputs at ${when}, so it is skipped ──`);
      continue;
    }

    const stepStarted = Date.now();

    console.log(`\n── pnpm ${step} ──`);

    const { status } = spawnSync('pnpm', [step], { stdio: 'inherit', env });

    if (status !== 0) {
      throw new Error(
        `pnpm ${step} failed after ${minutes(Date.now() - stepStarted)}. ` +
          'Run pnpm gate again once it is fixed: the steps that passed are not run again.',
      );
    }

    if (step === 'test:e2e') {
      flaky.push(...flakyIn(reportDir));
    }

    mkdirSync(join(pass, '..'), { recursive: true });
    writeFileSync(pass, `${sha.slice(0, 8)} ${new Date().toISOString()}\n`);
    console.log(`── pnpm ${step} passed in ${minutes(Date.now() - stepStarted)} ──`);
  }

  const stamp = stampPath(gitCommonDir, sha);

  mkdirSync(join(stamp, '..'), { recursive: true });
  writeFileSync(stamp, `${new Date().toISOString()}\n`);
  console.log(`\nThe gate passed on ${sha.slice(0, 8)} in ${minutes(Date.now() - started)}.`);

  if (flaky.length > 0) {
    const log = join(gitCommonDir, 'mela-gate', 'flaky.log');

    appendFileSync(
      log,
      flaky.map((test) => `${new Date().toISOString()} ${sha.slice(0, 8)} ${test}\n`).join(''),
    );
    console.log(
      `\n${String(flaky.length)} browser test(s) passed only on their retry. They are flaky: fix ` +
        `them, or list them in doc 20. Every one so far is in ${log}.`,
    );

    for (const test of flaky) {
      console.log(`  ${test}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
