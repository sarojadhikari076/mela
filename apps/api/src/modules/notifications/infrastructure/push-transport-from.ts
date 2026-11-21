import type { EnvService } from '#core/config/env.service.js';

import { ExpoPush } from './expo-push.js';
import { MailpitPush } from './mailpit-push.js';
import type { PushTransport } from './push-transport.js';

const LOCAL_ENVIRONMENTS = new Set(['development', 'test']);

/** Expo on a deployment, Mailpit on a laptop and in tests, unless `PUSH_DELIVERY` says otherwise. */
export function pushTransportFrom(env: EnvService): PushTransport {
  const delivery =
    env.get('PUSH_DELIVERY') ?? (LOCAL_ENVIRONMENTS.has(env.get('NODE_ENV')) ? 'mailpit' : 'expo');

  return delivery === 'expo'
    ? new ExpoPush({ url: env.get('EXPO_PUSH_URL'), accessToken: env.get('EXPO_ACCESS_TOKEN') })
    : new MailpitPush({ url: env.get('MAILPIT_URL'), from: env.get('EMAIL_FROM') });
}
