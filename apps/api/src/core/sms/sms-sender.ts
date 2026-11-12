import { SMS_COUNTRY_CODES, type SmsCountry } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';

import { MailpitSms } from './mailpit-sms.js';
import { smsCountryOf } from './phone-numbers.js';
import type { OutgoingSms, SmsGateway, SmsProvider, SmsResult } from './sms-gateway.js';
import { SparrowGateway } from './sparrow-gateway.js';
import { TwilioGateway } from './twilio-gateway.js';

export {
  SmsNotSentError,
  type OutgoingSms,
  type SmsProvider,
  type SmsResult,
} from './sms-gateway.js';

const LOCAL_ENVIRONMENTS = new Set(['development', 'test']);

/**
 * Texts a mobile in a country Mela texts (decision 454), through the gateway for its country:
 * Sparrow for Nepal, Twilio for the rest. A country whose gateway has no credentials goes to
 * Mailpit locally and in tests, so every SMS can be read there, and is not offered at all on a
 * deployment. One class, as `EmailSender` is, because the choice is made once at boot.
 */
@Injectable()
export class SmsSender {
  private readonly gateways: Readonly<Partial<Record<SmsCountry, SmsGateway>>>;

  constructor(env: EnvService) {
    const sparrow = sparrowFrom(env);
    const twilio = twilioFrom(env);
    const mailpit = LOCAL_ENVIRONMENTS.has(env.get('NODE_ENV'))
      ? new MailpitSms({ url: env.get('MAILPIT_URL'), from: env.get('EMAIL_FROM') })
      : null;

    this.gateways = Object.fromEntries(
      SMS_COUNTRY_CODES.flatMap((country) => {
        const gateway = (country === 'NP' ? sparrow : twilio) ?? mailpit;

        return gateway ? [[country, gateway]] : [];
      }),
    );
  }

  /** The countries this server can text, which a checkout offers SMS to. */
  get countries(): SmsCountry[] {
    return SMS_COUNTRY_CODES.filter((country) => country in this.gateways);
  }

  /** Whether a stored number can be texted from here. */
  canText(to: string): boolean {
    return this.gatewayFor(to) !== null;
  }

  /** Who a message to this number would go through, which its row records before it is sent. */
  providerFor(to: string): SmsProvider | null {
    return this.gatewayFor(to)?.provider ?? null;
  }

  async send(sms: OutgoingSms): Promise<SmsResult> {
    const gateway = this.gatewayFor(sms.to);

    if (!gateway) {
      return { outcome: 'REFUSED', provider: 'MAILPIT', reason: 'Not a number Mela texts' };
    }

    return gateway.send(sms);
  }

  private gatewayFor(to: string): SmsGateway | null {
    const country = smsCountryOf(to);

    return country === null ? null : (this.gateways[country] ?? null);
  }
}

function sparrowFrom(env: EnvService): SparrowGateway | null {
  const token = env.get('SPARROW_SMS_TOKEN');
  const from = env.get('SPARROW_SMS_FROM');

  return token && from
    ? new SparrowGateway({ url: env.get('SPARROW_SMS_URL'), token, from })
    : null;
}

function twilioFrom(env: EnvService): TwilioGateway | null {
  const accountSid = env.get('TWILIO_ACCOUNT_SID');
  const authToken = env.get('TWILIO_AUTH_TOKEN');
  const from = env.get('TWILIO_FROM');

  return accountSid && authToken && from
    ? new TwilioGateway({ url: env.get('TWILIO_URL'), accountSid, authToken, from })
    : null;
}
