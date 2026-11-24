import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { isDevHere, isStamped, stampPath, whyNoGate } from './gate.mjs';
import {
  planRelease,
  readArguments,
  RELEASE_ORDER,
  releaseStages,
  smokeChecksFor,
  whyNotReleasable,
} from './release.mjs';

test('all is the API, the worker and the three apps, in that order', () => {
  assert.deepEqual(planRelease(['all']), ['api', 'worker', 'web', 'dashboard', 'door']);
  assert.deepEqual(planRelease(['all']), RELEASE_ORDER);
});

test('targets run in release order, each once, whatever order they are named in', () => {
  assert.deepEqual(planRelease(['door', 'api']), ['api', 'door']);
  assert.deepEqual(planRelease(['frontends', 'worker', 'web']), [
    'worker',
    'web',
    'dashboard',
    'door',
  ]);
  assert.deepEqual(planRelease(['backend']), ['api', 'worker']);
});

test('an unknown target or none at all is refused before anything deploys', () => {
  assert.throws(() => planRelease([]), /Name what to release/);
  assert.throws(() => planRelease(['api', 'storefront']), /Unknown release target "storefront"/);
});

test('the API deploys alone first, then the worker and the apps together', () => {
  assert.deepEqual(releaseStages(planRelease(['all'])), [
    ['api'],
    ['worker', 'web', 'dashboard', 'door'],
  ]);
  assert.deepEqual(releaseStages(planRelease(['backend'])), [['api'], ['worker']]);
});

test('without the API, everything named deploys at once', () => {
  assert.deepEqual(releaseStages(planRelease(['frontends', 'worker'])), [
    ['worker', 'web', 'dashboard', 'door'],
  ]);
  assert.deepEqual(releaseStages(planRelease(['api'])), [['api']]);
});

const clean = { branch: 'main', dirty: false, head: 'abc', remoteHead: 'abc' };

test('a clean main at the commit GitHub has can be released', () => {
  assert.equal(whyNotReleasable(clean), undefined);
});

test('another branch, changes on disk, or a commit GitHub lacks cannot', () => {
  assert.match(whyNotReleasable({ ...clean, branch: 'spike' }), /Releases come from main/);
  assert.match(whyNotReleasable({ ...clean, dirty: true }), /working tree has changes/);
  assert.match(whyNotReleasable({ ...clean, head: 'def' }), /Push it first/);
});

test('--skip-gate and --no-build-cache are flags, not targets', () => {
  assert.deepEqual(readArguments(['all', '--skip-gate']), {
    names: ['all'],
    skipGate: true,
    noBuildCache: false,
  });
  assert.deepEqual(readArguments(['frontends', '--no-build-cache']), {
    names: ['frontends'],
    skipGate: false,
    noBuildCache: true,
  });
  assert.deepEqual(readArguments(['api', 'door']), {
    names: ['api', 'door'],
    skipGate: false,
    noBuildCache: false,
  });
});

test('a commit is released only once the gate has stamped it', () => {
  const gitDir = mkdtempSync(join(tmpdir(), 'mela-gate-'));

  assert.equal(isStamped(gitDir, 'abc123'), false);
  mkdirSync(join(gitDir, 'mela-gate'));
  writeFileSync(stampPath(gitDir, 'abc123'), 'now\n');
  assert.equal(isStamped(gitDir, 'abc123'), true);
  assert.equal(isStamped(gitDir, 'def456'), false);
});

test('the gate refuses a dirty tree and a running dev stack', () => {
  assert.match(whyNoGate({ dirty: true, devRunning: false }), /working tree has changes/);
  assert.match(whyNoGate({ dirty: false, devRunning: true }), /pnpm dev is running/);
  assert.equal(whyNoGate({ dirty: false, devRunning: false }), undefined);
});

test('the gate stops only for a dev stack this checkout runs, or one it cannot place', () => {
  const checkout = '/code/mela/.claude/worktrees/p2';

  assert.equal(isDevHere({ listening: false, devCheckout: undefined, checkout }), false);
  assert.equal(isDevHere({ listening: true, devCheckout: checkout, checkout }), true);
  assert.equal(isDevHere({ listening: true, devCheckout: undefined, checkout }), true);
  assert.equal(isDevHere({ listening: true, devCheckout: '/code/mela', checkout }), false);
});

test('after a release, each released site is asked for a page, and the API through its proxy', () => {
  assert.deepEqual(smokeChecksFor(['worker']), []);
  assert.deepEqual(smokeChecksFor(['api', 'worker', 'web']), [
    'https://app.melatickets.com/v1/auth/get-session',
    'https://melatickets.com/',
  ]);
});
