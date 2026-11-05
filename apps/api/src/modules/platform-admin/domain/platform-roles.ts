import {
  NO_PLATFORM_ACCESS_LABEL,
  PLATFORM_ROLE_LABELS,
  type PlatformRole,
} from '@ticketpulse/contracts';

/** How the platform log names each role, in the console and from the command line alike. */
export const ROLE_LABELS: Record<PlatformRole | 'NONE', string> = {
  ...PLATFORM_ROLE_LABELS,
  NONE: NO_PLATFORM_ACCESS_LABEL,
};
