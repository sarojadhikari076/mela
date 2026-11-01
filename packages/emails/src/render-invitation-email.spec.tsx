import { describe, expect, it } from 'vitest';

import { renderInvitationEmail } from './render-invitation-email.js';

const props = {
  organizationName: 'Riverside Events',
  inviterName: 'Alex',
  roleName: 'door staff',
  url: 'http://localhost:3001/invite#token',
};

describe('invitation email', () => {
  it('says who invited you, to what, and links to the invitation', async () => {
    const { subject, html, text } = await renderInvitationEmail(props);

    expect(subject).toBe('Join Riverside Events on TicketPulse');
    expect(html).toContain('href="http://localhost:3001/invite#token"');
    expect(text).toContain('Alex invited you');
    expect(text).toContain('door staff');
  });

  it('escapes a name, so an organisation can’t inject markup', async () => {
    const { html } = await renderInvitationEmail({
      ...props,
      organizationName: '<script>alert(1)</script>',
    });

    expect(html).not.toContain('<script>alert');
  });
});
