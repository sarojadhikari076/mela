import { describe, expect, it } from 'vitest';

import { renderVerifyEmail } from './account-emails.js';
import { PREVIEW_SITE } from './fixtures.js';

describe('the email that confirms a new account', () => {
  it('puts the code in the subject and the body, and says how long it lasts', async () => {
    const { subject, text } = await renderVerifyEmail({
      site: PREVIEW_SITE,
      name: 'Priya',
      language: 'en',
      code: '482913',
      minutes: 10,
    });

    expect(subject).toBe('482913 is your Mela code');
    expect(text).toContain('482913');
    expect(text).toContain('10 minutes');
  });

  it('is in Nepali for someone who reads the dashboard in Nepali', async () => {
    const { subject } = await renderVerifyEmail({
      site: PREVIEW_SITE,
      name: 'प्रिया',
      language: 'ne',
      code: '482913',
      minutes: 10,
    });

    expect(subject).toBe('482913 तपाईंको मेला कोड हो');
  });
});
