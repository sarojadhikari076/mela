import {
  ABROAD_KEY_PATTERN,
  MAX_BLESSINGS,
  SHOWN_BLESSINGS,
  type AbroadPage,
  type BlessingInput,
  type HallScreen,
  type ShownBlessing,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { BotCheckService } from '#core/bot-check/bot-check.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { FamilyBookings, type FamilyBookingFacts } from '../../bookings/index.js';
import { ObjectStorage } from '../../media/index.js';
import { writeBuyerPush } from '../../notifications/index.js';
import { AbroadPageNotFoundError, BlessingLimitError } from '../domain/abroad-errors.js';
import { isShowable } from '../domain/abroad.js';
import {
  AbroadRepository,
  type BlessingRow,
  type PageRow,
} from '../infrastructure/abroad.repository.js';

const shownOf = ({ name, message, createdAt }: BlessingRow): ShownBlessing => ({
  name,
  message,
  at: createdAt.toISOString(),
});

/**
 * The page from abroad as anyone with its link reads it (P2e, decisions 959 to 962): found by its
 * key alone, open only while the host has it open and the function is agreed, and showing the
 * least: the function by its family, occasion, day, venue and start, the stream, how to send
 * sagun, and the blessings the host let through. A closed page, a cancelled function and a key
 * that opens nothing are the same 404.
 */
@Injectable()
export class AbroadPages {
  constructor(
    private readonly pages: AbroadRepository,
    private readonly bookings: FamilyBookings,
    private readonly storage: ObjectStorage,
    private readonly botCheck: BotCheckService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
  ) {}

  async read(key: string): Promise<AbroadPage> {
    const { page, facts } = await this.open(key);
    const [shown, count] = await Promise.all([
      this.pages.shown(page.id, SHOWN_BLESSINGS),
      this.pages.count(page.id),
    ]);
    const hasSagun = page.sagunNote !== null || page.sagunQrKey !== null;

    return {
      familyName: facts.familyName,
      occasion: facts.occasion,
      date: facts.date,
      venueName: facts.venueName,
      startMinute: facts.startMinute,
      streamUrl: page.streamUrl,
      sagun: hasSagun
        ? {
            note: page.sagunNote,
            qrUrl: page.sagunQrKey === null ? null : this.storage.publicUrlOf(page.sagunQrKey),
          }
        : null,
      blessings: shown.map(shownOf),
      takesBlessings: count < MAX_BLESSINGS,
    };
  }

  /** What the hall's screen cycles through. */
  async screen(key: string): Promise<HallScreen> {
    const { page, facts } = await this.open(key);

    return {
      familyName: facts.familyName,
      occasion: facts.occasion,
      blessings: (await this.pages.shown(page.id, SHOWN_BLESSINGS)).map(shownOf),
    };
  }

  /**
   * A guest's blessing, held for the host (decision 961): past the bot check where the storefront
   * has one, within the address's rate limit, and up to the page's limit.
   */
  async bless(key: string, input: BlessingInput, clientAddress: string): Promise<void> {
    const { page } = await this.open(key);

    await this.botCheck.assertHuman(input.botCheckToken, clientAddress);

    const isTaken = await this.pages.inTransaction(async (transaction) => {
      await this.pages.lockBlessings(transaction, page.id);

      if ((await this.pages.countBlessings(transaction, page.id)) >= MAX_BLESSINGS) {
        return false;
      }

      const waiting = await this.pages.countBlessings(transaction, page.id, 'PENDING');

      await this.pages.addBlessing(transaction, page, { name: input.name, message: input.message });

      // The host hears in Mela as the first one waits (decision 1050); more before they look are
      // in the same list, so a busy evening doesn't buzz their phone for each.
      if (waiting === 0) {
        await writeBuyerPush(transaction, { kind: 'BLESSING_WAITING', bookingId: page.bookingId });
      }

      return true;
    });

    if (!isTaken) {
      throw new BlessingLimitError();
    }
  }

  /** The open page a key leads to, with its function's facts, or 404. */
  private async open(key: string): Promise<{ page: PageRow; facts: FamilyBookingFacts }> {
    const page = ABROAD_KEY_PATTERN.test(key) ? await this.pages.byKey(key) : null;

    if (!page?.isOpen) {
      throw new AbroadPageNotFoundError();
    }

    const facts = await this.cls.run(() => {
      this.tenant.enter(page.organizationId);

      return this.bookings.facts(page.bookingId);
    });

    if (!facts || !isShowable(facts.status)) {
      throw new AbroadPageNotFoundError();
    }

    return { page, facts };
  }
}
