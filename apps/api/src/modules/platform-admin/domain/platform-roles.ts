import type { PlatformRole } from '@ticketpulse/contracts';

/** How the platform log names each role, in the console and from the command line alike. */
export const ROLE_LABELS: Record<PlatformRole | 'NONE', string> = {
  ADMIN: 'Platform admin',
  SUPPORT: 'Support',
  NONE: 'No platform access',
};
