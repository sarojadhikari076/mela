export const STORAGE_STATE = 'test-results/.auth/organiser.json';
export const NAME = 'Playwright Organiser';
export const PASSWORD = 'e2e-only-test-password';

export function organiserEmail(): string {
  const email = process.env.E2E_EMAIL;

  if (!email) {
    throw new Error('E2E_EMAIL is not set');
  }

  return email;
}

/** Unique per run, because the web address it produces is unique across the platform. */
export function organizationName(): string {
  return `Riverside ${organiserEmail().replace(/\D/g, '')}`;
}
