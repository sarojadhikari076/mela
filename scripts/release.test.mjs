import { test } from 'node:test';
import assert from 'node:assert/strict';

import { planRelease, RELEASE_ORDER, whyNotReleasable } from './release.mjs';

test('all is the API, then the worker, then the three apps', () => {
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

const clean = { branch: 'main', dirty: false, head: 'abc', remoteHead: 'abc' };

test('a clean main at the commit GitHub has can be released', () => {
  assert.equal(whyNotReleasable(clean), undefined);
});

test('another branch, changes on disk, or a commit GitHub lacks cannot', () => {
  assert.match(whyNotReleasable({ ...clean, branch: 'spike' }), /Releases come from main/);
  assert.match(whyNotReleasable({ ...clean, dirty: true }), /working tree has changes/);
  assert.match(whyNotReleasable({ ...clean, head: 'def' }), /Push it first/);
});
