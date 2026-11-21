import type { Language, NativeApp, PushData } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import { DevicesRepository } from '../infrastructure/devices.repository.js';
import { PushTransport } from '../infrastructure/push-transport.js';

/** A push's two lines, in one language. */
export type PushWords = { title: string; body: string };

export type PushRequest = {
  userIds: string[];
  app: NativeApp;
  /** What it says, in each reader's language. */
  words: (language: Language) => PushWords;
  /** What a tap opens; each phone's push names its own account beside it. */
  opens: Omit<PushData, 'userId'>;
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

  async send({ userIds, app, words, opens }: PushRequest): Promise<void> {
    const addresses = await this.devices.addressesFor(userIds, app, this.clock.now());

    if (addresses.length === 0) {
      return;
    }

    const { deadTokens } = await this.transport.send(
      addresses.map(({ userId, pushToken, language }) => ({
        to: pushToken,
        ...words(language),
        data: { ...opens, userId },
      })),
    );

    await this.devices.forget(deadTokens);
  }
}
