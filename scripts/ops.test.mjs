import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const root = new URL('..', import.meta.url);

const envFile = (text) => {
  const file = join(mkdtempSync(join(tmpdir(), 'ops-')), '.env.deploy');

  writeFileSync(file, text);

  return file;
};

const tokensOf = (file, ...keys) =>
  spawnSync('bash', ['-c', 'source scripts/ops.sh; ops_tokens "$@"', '_', file, ...keys], {
    cwd: root,
    encoding: 'utf8',
  }).stdout;

const DEPLOY_FILE = [
  "DATABASE_URL='postgresql://owner:secret@ep-example.neon.tech/meladb'",
  "NODE_ENV='production'",
  "VERCEL_TOKEN='vcp_example'",
  'NEON_API_KEY=napi_unquoted',
  'CLOUDFLARE_ACCOUNT_ID="double-quoted"',
  "STRIPE_API_KEY='sk_test_example'",
  '# RAILWAY_TOKEN=commented-out',
  "RAILWAY_API_TOKEN='first'",
  "RAILWAY_API_TOKEN='last'",
].join('\n');

test('only the keys asked for leave the file, quotes removed, the last one winning', () => {
  assert.equal(
    tokensOf(envFile(DEPLOY_FILE), 'RAILWAY_TOKEN', 'RAILWAY_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'),
    'RAILWAY_API_TOKEN=last\nCLOUDFLARE_ACCOUNT_ID=double-quoted\n',
  );
  assert.equal(tokensOf(envFile(DEPLOY_FILE), 'NEON_API_KEY'), 'NEON_API_KEY=napi_unquoted\n');
});

test('a value that is only a quote is left as it is', () => {
  assert.equal(tokensOf(envFile("VERCEL_TOKEN='"), 'VERCEL_TOKEN'), "VERCEL_TOKEN='\n");
});

// A stand-in for each CLI on PATH that prints the environment it was given and its arguments.
const fakeBin = (...names) => {
  const bin = mkdtempSync(join(tmpdir(), 'ops-bin-'));

  for (const name of names) {
    writeFileSync(join(bin, name), '#!/usr/bin/env bash\nenv\necho "args: $*"\n', { mode: 0o755 });
  }

  return bin;
};

const run = (args, env = {}) =>
  spawnSync('bash', ['scripts/ops.sh', ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

test('a CLI gets its own token, nobody else’s, and never the database or NODE_ENV', () => {
  const { status, stdout } = run(['vercel', 'env', 'ls'], {
    PATH: `${fakeBin('vercel')}:${process.env.PATH}`,
    // Each of these is already in the caller's environment, and none may reach the CLI.
    DATABASE_URL: 'postgresql://from-the-caller',
    NODE_ENV: 'production',
    NEON_API_KEY: 'napi_from_the_caller',
    RAILWAY_TOKEN: 'from-the-caller',
    OPS_ENV_FILE: envFile(DEPLOY_FILE),
  });

  assert.equal(status, 0);
  assert.match(stdout, /^VERCEL_TOKEN=vcp_example$/m);
  assert.match(stdout, /^args: env ls$/m);
  assert.doesNotMatch(stdout, /DATABASE_URL|^NODE_ENV=|NEON_API_KEY|STRIPE_API_KEY|RAILWAY_/m);
});

test('stripe runs in the same Docker image as stripe:listen, with only its key passed in', () => {
  const { status, stdout } = run(['stripe', 'events', 'list'], {
    PATH: `${fakeBin('docker')}:${process.env.PATH}`,
    OPS_ENV_FILE: envFile(DEPLOY_FILE),
  });

  assert.equal(status, 0);
  assert.match(stdout, /^STRIPE_API_KEY=sk_test_example$/m);
  assert.match(
    stdout,
    /^args: run --rm -i -e STRIPE_API_KEY stripe\/stripe-cli:latest events list$/m,
  );
  assert.doesNotMatch(stdout, /VERCEL_TOKEN|DATABASE_URL/);
});

test('sentry is told to prefer the token it is given over a stored login', () => {
  const { stdout } = run(['sentry', 'issue', 'list'], {
    PATH: `${fakeBin('sentry')}:${process.env.PATH}`,
    OPS_ENV_FILE: envFile("SENTRY_AUTH_TOKEN='sntryu_example'\nSENTRY_ORG='mela-ks'\n"),
  });

  assert.match(stdout, /^SENTRY_AUTH_TOKEN=sntryu_example$/m);
  assert.match(stdout, /^SENTRY_ORG=mela-ks$/m);
  assert.match(stdout, /^SENTRY_FORCE_ENV_TOKEN=1$/m);
});

test('anything but the seven CLIs is refused', () => {
  for (const args of [[], ['env'], ['bash', '-c', 'env'], ['docker', 'ps']]) {
    const { status, stderr } = run(args);

    assert.equal(status, 64);
    assert.match(stderr, /Usage: pnpm ops/);
  }
});

test('a missing file is named, and nothing runs', () => {
  const { status, stderr } = run(['neonctl', '--version'], { OPS_ENV_FILE: '/nonexistent/.env' });

  assert.equal(status, 1);
  assert.match(stderr, /No \/nonexistent\/\.env/);
});
