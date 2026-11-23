import type { BuyerPushData, Language, NativeApp, PushData } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import { DevicesRepository } from '../infrastructure/devices.repository.js';
import { PushTransport } from '../infrastructure/push-transport.js';

/** A push's two lines, in one language. */
export type PushWords = { title: string; body: string };

/** What a tap opens: Mela Business's names its organisation too. Each push names its account. */
export type PushOpens = Omit<PushData, 'userId'> | Omit<BuyerPushData, 'userId'>;

export type PushRequest = {
  userIds: string[];
  app: NativeApp;
  /** What it says, in each reader's language. */
  words: (language: Language) => PushWords;
  /** What a tap opens; each phone's push names its own account beside it. */
  opens: PushOpens;
};

/** One person, and what a tap opens for them, when each opens a screen of their own. */
export type PushRecipient = { userId: string; opens: PushOpens };

export type PushEachRequest = Omit<PushRequest, 'userIds' | 'opens'> & {
  recipients: readonly PushRecipient[];
};

/**
 * Sends a push to people on every phone they take an app's pushes on (decision 1001). Other
 * modules decide who hears what, and in which words; this one knows only the phones. A token Expo
 * says is dead is dropped as it answers.
 */
@Injectable()
export class Pushes {
  constructor(
    private readonly devices: DevicesRepository,
    private readonly transport: PushTransport,
    private readonly clock: Clock,
  ) {}

  send({ userIds, app, words, opens }: PushRequest): Promise<void> {
    return this.sendEach({ app, words, recipients: userIds.map((userId) => ({ userId, opens })) });
  }

  /**
   * Each person's push opens their own screen, such as Mela's pushes about an event, where each
   * buyer opens their own order (decision 1050). One read of the phones and one send for them all.
   */
  async sendEach({ recipients, app, words }: PushEachRequest): Promise<void> {
    const opensFor = new Map(recipients.map(({ userId, opens }) => [userId, opens]));
    const addresses = await this.devices.addressesFor([...opensFor.keys()], app, this.clock.now());

    if (addresses.length === 0) {
      return;
    }

    const { deadTokens } = await this.transport.send(
      addresses.flatMap(({ userId, pushToken, language }) => {
        const opens = opensFor.get(userId);

        return opens ? [{ to: pushToken, ...words(language), data: { ...opens, userId } }] : [];
      }),
    );

    await this.devices.forget(deadTokens);
  }
}
