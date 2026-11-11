import {
  renderSignInMethodEmail,
  renderTwoFactorChangedEmail,
  renderWelcomeEmail,
} from '@mela/emails';
import { formatDateTimeIn, HOME_TIME_ZONE } from '@mela/i18n';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import {
  SIGN_IN_METHOD_CHANGED_TOPIC,
  SOCIAL_PROVIDERS,
  TWO_FACTOR_CHANGED_TOPIC,
  USER_SIGNED_UP_TOPIC,
} from '../infrastructure/account-outbox.js';

import { firstName } from './first-name.js';
import { UserDirectory } from './user-directory.js';

/** A provider added this soon after sign-up was how they signed up, so the welcome covers it. */
const SIGN_UP_WINDOW_MS = 2 * 60_000;

const signedUpSchema = z.object({ userId: z.uuid() });
const twoFactorSchema = z.object({
  userId: z.uuid(),
  isEnabled: z.boolean(),
  at: z.iso.datetime(),
});
const signInMethodSchema = z.object({
  userId: z.uuid(),
  provider: z.enum(SOCIAL_PROVIDERS),
  isConnected: z.boolean(),
  at: z.iso.datetime(),
});

/**
 * The welcome, and a notice whenever something changes how someone signs in, so a person whose
 * account was taken over hears about it at an address the intruder can't quietly change.
 */
@Injectable()
export class AccountEmailHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly users: UserDirectory,
    private readonly email: EmailSender,
  ) {}

  onModuleInit(): void {
    this.registry.on(USER_SIGNED_UP_TOPIC, (payload) => this.signedUp(payload));
    this.registry.on(TWO_FACTOR_CHANGED_TOPIC, (payload) => this.twoFactorChanged(payload));
    this.registry.on(SIGN_IN_METHOD_CHANGED_TOPIC, (payload) => this.signInMethodChanged(payload));
  }

  private async find(userId: string) {
    return (await this.users.findByIds([userId])).get(userId) ?? null;
  }

  async signedUp(payload: unknown): Promise<void> {
    const user = await this.find(signedUpSchema.parse(payload).userId);

    if (!user) {
      return;
    }

    await this.email.send({
      to: user.email,
      tag: 'welcome',
      ...(await renderWelcomeEmail({
        site: this.email.site,
        name: firstName(user.name),
        language: user.language,
      })),
    });
  }

  async twoFactorChanged(payload: unknown): Promise<void> {
    const { userId, isEnabled, at } = twoFactorSchema.parse(payload);
    const user = await this.find(userId);

    if (!user) {
      return;
    }

    await this.email.send({
      to: user.email,
      tag: isEnabled ? 'two-factor-on' : 'two-factor-off',
      ...(await renderTwoFactorChangedEmail({
        site: this.email.site,
        name: firstName(user.name),
        language: user.language,
        isEnabled,
        when: formatDateTimeIn(at, { timeZone: HOME_TIME_ZONE, language: user.language }),
      })),
    });
  }

  async signInMethodChanged(payload: unknown): Promise<void> {
    const { userId, provider, isConnected, at } = signInMethodSchema.parse(payload);
    const [user, joinedAt] = await Promise.all([this.find(userId), this.users.joinedAt(userId)]);

    if (!user || !joinedAt) {
      return;
    }

    if (isConnected && new Date(at).getTime() - joinedAt.getTime() < SIGN_UP_WINDOW_MS) {
      return;
    }

    await this.email.send({
      to: user.email,
      tag: isConnected ? 'sign-in-connected' : 'sign-in-disconnected',
      ...(await renderSignInMethodEmail({
        site: this.email.site,
        name: firstName(user.name),
        language: user.language,
        provider,
        isConnected,
        when: formatDateTimeIn(at, { timeZone: HOME_TIME_ZONE, language: user.language }),
      })),
    });
  }
}
