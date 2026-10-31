import { describe, expect, it } from 'vitest';

import { renderWelcomeEmail } from './render-welcome-email.js';

describe('renderWelcomeEmail', () => {
  it('renders the same message as HTML and plain text', async () => {
    const email = await renderWelcomeEmail({ name: 'Alex' });

    expect(email.subject).toBe('Welcome to TicketPulse');
    expect(email.html).toContain('<html');
    expect(email.html).toContain('Alex');
    expect(email.text).toContain('Alex');
    expect(email.text).not.toContain('<');
  });

  it('escapes a name, so it can’t inject markup', async () => {
    const { html } = await renderWelcomeEmail({ name: '<script>alert(1)</script>' });

    expect(html).not.toContain('<script>alert(1)</script>');
  });
});
