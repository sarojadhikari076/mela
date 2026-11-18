import type { EnvService } from '../config/env.service.js';

export type AppOrigins = {
  /** Every Mela app a browser calls the API from. */
  all: readonly string[];
  /** The ones people sign in to, so the only ones a session may come from (decision 733). */
  signedIn: readonly string[];
};

export function appOrigins(env: EnvService): AppOrigins {
  const signedIn = [env.get('DASHBOARD_URL'), env.get('DOOR_URL')];

  return { all: [env.get('WEB_URL'), ...signedIn], signedIn };
}
