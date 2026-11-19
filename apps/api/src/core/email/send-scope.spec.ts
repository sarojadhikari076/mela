import { describe, expect, it } from 'vitest';

import { scopedIdempotencyKey, withSendScope } from './send-scope.js';

const keysFor = (name: string, emails: [string, string][]) =>
  withSendScope(name, () =>
    Promise.resolve(emails.map(([to, tag]) => scopedIdempotencyKey(to, tag))),
  );

describe('the idempotency key of an email sent by a job (decision 810)', () => {
  const emails: [string, string][] = [
    ['owner@example.com', 'team-notice'],
    ['finance@example.com', 'team-notice'],
  ];

  it('is the same when the job runs again, so a retry resends nothing that went', async () => {
    expect(await keysFor('job-1/0', emails)).toEqual(await keysFor('job-1/0', emails));
  });

  it('differs between jobs, and between the emails of one job', async () => {
    const [first, second] = await keysFor('job-1/0', emails);

    expect(first).not.toBe(second);
    expect(await keysFor('job-2/0', emails)).not.toEqual(await keysFor('job-1/0', emails));
  });

  it('tells apart two emails of one kind to one person in one run', async () => {
    const [first, second] = await keysFor('job-1/0', [emails[0], emails[0]] as [string, string][]);

    expect(first).not.toBe(second);
  });

  it('is the same whatever case the address is written in', async () => {
    const [lower] = await keysFor('job-1/0', [['owner@example.com', 'team-notice']]);
    const [upper] = await keysFor('job-1/0', [['Owner@Example.com', 'team-notice']]);

    expect(lower).toBe(upper);
  });

  it('is absent outside a job, where nothing retries the send', () => {
    expect(scopedIdempotencyKey('owner@example.com', 'team-notice')).toBeUndefined();
  });

  it('keeps two jobs running at once apart', async () => {
    const [a, b] = await Promise.all([keysFor('job-a/0', emails), keysFor('job-b/0', emails)]);

    expect(a).not.toEqual(b);
    expect(a).toEqual(await keysFor('job-a/0', emails));
  });
});
