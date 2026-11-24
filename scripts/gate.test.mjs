import { test } from 'node:test';
import assert from 'node:assert/strict';

import { flakyTests, GATE_STEPS, inputsKey, passPath, STEP_IGNORES } from './gate.mjs';

/** Three files as `git ls-tree -r -z HEAD` lists them: mode, type, content hash, then the path. */
const TREE = [
  '100644 blob 1111111111111111111111111111111111111111\tapps/api/src/main.ts',
  '100644 blob 2222222222222222222222222222222222222222\tapps/dashboard/src/page.tsx',
  '100644 blob 3333333333333333333333333333333333333333\tdocs/STATUS.md',
];

/** The same tree with one file's content changed. */
const changed = (path) =>
  TREE.map((entry) =>
    entry.endsWith(`\t${path}`) ? entry.replace(/blob \w+/, 'blob 9999') : entry,
  );

test('every step says what it cannot read, and no other step is named', () => {
  assert.deepEqual(Object.keys(STEP_IGNORES).sort(), [...GATE_STEPS].sort());
});

test('a step keeps its key when only a file it cannot read changes', () => {
  const ignores = STEP_IGNORES.coverage;

  assert.equal(
    inputsKey(changed('docs/STATUS.md'), ignores, 'coverage'),
    inputsKey(TREE, ignores, 'coverage'),
  );
  assert.equal(
    inputsKey(changed('apps/dashboard/src/page.tsx'), ignores, 'coverage'),
    inputsKey(TREE, ignores, 'coverage'),
  );
});

test('a step gets a new key when a file it reads changes', () => {
  const ignores = STEP_IGNORES.coverage;

  assert.notEqual(
    inputsKey(changed('apps/api/src/main.ts'), ignores, 'coverage'),
    inputsKey(TREE, ignores, 'coverage'),
  );
});

test('check reads everything, docs included, since it formats them', () => {
  assert.notEqual(
    inputsKey(changed('docs/STATUS.md'), STEP_IGNORES.check, 'check'),
    inputsKey(TREE, STEP_IGNORES.check, 'check'),
  );
});

test('the browser suite reads the web apps, and a new file counts until it is ignored', () => {
  const ignores = STEP_IGNORES['test:e2e'];

  assert.notEqual(
    inputsKey(changed('apps/dashboard/src/page.tsx'), ignores, 'e2e'),
    inputsKey(TREE, ignores, 'e2e'),
  );
  assert.notEqual(
    inputsKey([...TREE, '100644 blob 4444\tinfra/new.yaml'], ignores, 'e2e'),
    inputsKey(TREE, ignores, 'e2e'),
  );
});

test('the same files under another step or Node version are another key', () => {
  assert.notEqual(inputsKey(TREE, [], 'build\nv24.1.0\n'), inputsKey(TREE, [], 'build\nv24.2.0\n'));
  assert.notEqual(inputsKey(TREE, [], 'build\n'), inputsKey(TREE, [], 'test:e2e\n'));
});

test('a pass is kept beside the stamps, under a name a file system takes', () => {
  assert.equal(
    passPath('/repo/.git', 'test:e2e', 'abc'),
    '/repo/.git/mela-gate/passes/test-e2e-abc',
  );
});

test('a test that passed only on its retry is named with its project, file and describe', () => {
  const report = {
    suites: [
      {
        title: 'settings.spec.ts',
        specs: [],
        suites: [
          {
            title: 'as the owner',
            specs: [
              {
                title: 'asks before a link leaves',
                file: 'settings.spec.ts',
                line: 63,
                tests: [{ projectName: 'dashboard', status: 'flaky' }],
              },
              {
                title: 'discards',
                file: 'settings.spec.ts',
                line: 93,
                tests: [{ projectName: 'dashboard', status: 'expected' }],
              },
            ],
          },
        ],
      },
      {
        title: 'tax.spec.ts',
        specs: [
          {
            title: 'reports the tax',
            file: 'tax.spec.ts',
            line: 40,
            tests: [{ projectName: 'dashboard', status: 'unexpected' }],
          },
        ],
      },
    ],
  };

  assert.deepEqual(flakyTests(report), [
    '[dashboard] settings.spec.ts:63 › as the owner › asks before a link leaves',
  ]);
  assert.deepEqual(flakyTests({}), []);
});
