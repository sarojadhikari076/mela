import { describe, expect, it } from 'vitest';

import { renderSignInCodeEmail } from './buyer-emails.js';
import { PREVIEW_SITE } from './fixtures.js';

describe('the email with a buyer’s sign-in code (decision 1034)', () => {
  it('puts the code in the subject and the body, and says how long it lasts', async () => {
    const { subject, text } = await renderSignInCodeEmail({
      site: PREVIEW_SITE,
      language: 'en',
      code: '482913',
      minutes: 10,
    });

    expect(subject).toBe('482913 is your code to sign in to Mela');
    expect(text).toContain('482913');
    expect(text).toContain('10 minutes');
  });

  it('is in Nepali when asked for in Nepali', async () => {
    const { subject } = await renderSignInCodeEmail({
      site: PREVIEW_SITE,
      language: 'ne',
      code: '482913',
      minutes: 10,
    });

    expect(subject).toBe('482913 मेलामा साइन इन गर्ने तपाईंको कोड हो');
  });
});
