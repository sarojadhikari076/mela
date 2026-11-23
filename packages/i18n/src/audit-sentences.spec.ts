import type { AuditEntry } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { describeAuditEntry, type Translate } from './audit-sentences.js';

/** Says back the key and its values, so a test reads which message was asked for, with what. */
const echo: Translate = (key, values) =>
  values === undefined ? key : `${key} ${JSON.stringify(values)}`;

const entry = (overrides: Partial<AuditEntry>): AuditEntry => ({
  id: '019a0000-0000-7000-8000-000000000001',
  action: 'MEMBER_ROLE_CHANGED',
  actorName: 'Asha Admin',
  actorEmail: 'admin@mela.com',
  targetId: 'eve',
  targetLabel: 'Eve Manager',
  before: null,
  after: null,
  ip: null,
  at: '2026-11-23T09:00:00.000Z',
  ...overrides,
});

describe('what an audit entry says happened', () => {
  it('names a role change by both roles, in the reader’s words', () => {
    expect(
      describeAuditEntry(entry({ before: { role: 'event_manager' }, after: { role: 'admin' } }), {
        t: echo,
        roles: (key) => `role:${key}`,
      }),
    ).toBe(
      'action.MEMBER_ROLE_CHANGED {"target":"Eve Manager","from":"role:event_manager","to":"role:admin"}',
    );
  });

  it('keeps a role since retired as it was written', () => {
    expect(
      describeAuditEntry(entry({ action: 'MEMBER_REMOVED', before: { role: 'promoter' } }), {
        t: echo,
        roles: (key) => `role:${key}`,
      }),
    ).toBe('action.MEMBER_REMOVED {"target":"Eve Manager","role":"promoter"}');
  });
});
