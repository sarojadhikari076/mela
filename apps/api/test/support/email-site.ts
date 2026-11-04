import type { EmailSite } from '@ticketpulse/emails';

/** For a test that stands in for `EmailSender`, which templates ask where links point. */
export const EMAIL_SITE: EmailSite = {
  webUrl: 'http://localhost:3000',
  dashboardUrl: 'http://localhost:3001',
};
