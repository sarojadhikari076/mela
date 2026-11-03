import { describe, expect, it } from 'vitest';

import { renderPasswordChangedEmail, renderPasswordResetEmail } from './render-password-emails.js';

describe('password reset email', () => {
  it('links to the reset page with the token in the fragment, and says how long it lasts', async () => {
    const { subject, html, text } = await renderPasswordResetEmail({
      name: 'Alex',
      url: 'http://localhost:3001/reset-password#token',
      minutes: 30,
    });

    expect(subject).toBe('Reset your TicketPulse password');
    expect(html).toContain('href="http://localhost:3001/reset-password#token"');
    expect(text).toContain('30 minutes');
    expect(text).toContain("If you didn't ask for this");
  });

  it('escapes a name, so nobody can inject markup through their own account', async () => {
    const { html } = await renderPasswordResetEmail({
      name: '<script>alert(1)</script>',
      url: 'http://localhost:3001/reset-password#token',
      minutes: 30,
    });

    expect(html).not.toContain('<script>alert');
  });
});

describe('password changed email', () => {
  it('says what happened and how to take the account back', async () => {
    const { subject, html, text } = await renderPasswordChangedEmail({
      name: 'Alex',
      resetUrl: 'http://localhost:3001/forgot-password',
    });

    expect(subject).toBe('Your TicketPulse password was changed');
    expect(html).toContain('href="http://localhost:3001/forgot-password"');
    expect(text).toContain('every device was signed out');
  });
});
