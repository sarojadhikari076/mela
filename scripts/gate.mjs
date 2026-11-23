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
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { createConnection } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The gate's steps, in the order they run: the fast, broad ones first. */
export const GATE_STEPS = ['check', 'coverage', 'test:one-connection', 'build', 'test:e2e'];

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

async function main() {
  process.chdir(fileURLToPath(new URL('..', import.meta.url)));

  const sha = git('rev-parse', 'HEAD');
  const checkout = git('rev-parse', '--show-toplevel');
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

  const started = Date.now();

  for (const step of GATE_STEPS) {
    const stepStarted = Date.now();

    console.log(`\n── pnpm ${step} ──`);

    const { status } = spawnSync('pnpm', [step], { stdio: 'inherit' });

    if (status !== 0) {
      throw new Error(`pnpm ${step} failed after ${minutes(Date.now() - stepStarted)}`);
    }

    console.log(`── pnpm ${step} passed in ${minutes(Date.now() - stepStarted)} ──`);
  }

  const gitCommonDir = git('rev-parse', '--path-format=absolute', '--git-common-dir');
  const stamp = stampPath(gitCommonDir, sha);

  mkdirSync(join(stamp, '..'), { recursive: true });
  writeFileSync(stamp, `${new Date().toISOString()}\n`);
  console.log(`\nThe gate passed on ${sha.slice(0, 8)} in ${minutes(Date.now() - started)}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
