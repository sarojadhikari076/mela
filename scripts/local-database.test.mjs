import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const isLocal = (url) =>
  spawnSync('bash', ['-c', 'source scripts/local-database.sh; is_local_database "$1"', '_', url], {
    cwd: new URL('..', import.meta.url),
  }).status === 0;

for (const url of [
  'postgresql://mela:mela@localhost:5432/mela',
  'postgresql://mela:mela@127.0.0.1:5432/mela?schema=public',
  'postgres://mela@localhost/mela',
  'postgresql://mela:p%40ss@localhost:5433/mela',
]) {
  test(`${url} is local`, () => assert.equal(isLocal(url), true));
}

for (const url of [
  'postgresql://mela:mela@db.example.com:5432/mela',
  // The old glob took these for local, because `@localhost:` appears later in the string.
  'postgresql://mela:mela@db.example.com:5432/mela?options=@localhost:5432',
  'postgresql://mela:mela@db.example.com/x@localhost:5432/mela',
  'postgresql://localhost@db.example.com:5432/mela',
  'postgresql://mela:mela@localhost.evil.com:5432/mela',
  'postgresql://mela:mela@127.0.0.1.evil.com/mela',
  'mysql://mela@localhost:3306/mela',
  '',
]) {
  test(`${url || '(empty)'} is not local`, () => assert.equal(isLocal(url), false));
}
