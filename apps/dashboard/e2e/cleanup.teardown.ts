import { execFileSync } from 'node:child_process';

import { test as teardown } from './support';

teardown('remove the events these tests created', () => {
  execFileSync('pnpm', ['--filter', '@ticketpulse/api', 'seed:clean'], { stdio: 'pipe' });
});
