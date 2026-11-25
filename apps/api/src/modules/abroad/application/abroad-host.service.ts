import { randomUUID } from 'node:crypto';

import {
  isUuid,
  type AbroadSettings,
  type AbroadSettingsInput,
  type BlessingDecision,
  type SagunQrUpload,
  type SagunQrUploadInput,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { FamilyCredential } from '#core/family-proof/family-callers.js';
import { Clock } from '#core/time/clock.js';

import { FamilyPages, NotTheHostError, type OpenedBooking } from '../../hosts/index.js';
import {
  ObjectStorage,
  QR_IMAGE_LIMITS,
  reencodeImage,
  UPLOAD_EXPIRY_SECONDS,
} from '../../media/index.js';
import {
  AbroadPageClosedError,
  BlessingNotFoundError,
  SagunQrNotUploadedError,
} from '../domain/abroad-errors.js';
import { forTheHost, isShowable, newPageKey, qrImageKey, qrUploadKey } from '../domain/abroad.js';
import { AbroadRepository, type PageRow } from '../infrastructure/abroad.repository.js';

/** Before the first save: closed, with nothing on it. */
const UNSAVED: AbroadSettings = {
  isOpen: false,
  key: null,
  streamUrl: null,
  sagunNote: null,
  sagunQrUrl: null,
  blessings: [],
};

/**
 * The host's side of the page from abroad (P2e, decisions 958 to 963): opening and closing it,
 * the stream's link, how to send sagun with the family's own QR image, and letting each blessing
 * through or hiding it. The host's alone, on the family's proof, never a venue role (rule 4).
 */
@Injectable()
export class AbroadHost {
  constructor(
    private readonly family: FamilyPages,
    private readonly pages: AbroadRepository,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  read(credential: FamilyCredential, bookingId: string): Promise<AbroadSettings> {
    return this.asHost(credential, bookingId, async () => {
      const page = await this.pages.ofBooking(bookingId);

      return page ? this.settingsOf(page) : UNSAVED;
    });
  }

  save(
    credential: FamilyCredential,
    bookingId: string,
    input: AbroadSettingsInput,
  ): Promise<AbroadSettings> {
    return this.asHost(credential, bookingId, async ({ facts }) => {
      // Closing is always allowed; opening only for an agreed function.
      if (input.isOpen && !isShowable(facts.status)) {
        throw new AbroadPageClosedError();
      }

      return this.settingsOf(await this.pages.save(bookingId, input, newPageKey()));
    });
  }

  decide(
    credential: FamilyCredential,
    bookingId: string,
    blessingId: string,
    { status }: BlessingDecision,
  ): Promise<AbroadSettings> {
    return this.asHost(credential, bookingId, async () => {
      const page = await this.pages.ofBooking(bookingId);
      const isDecided =
        page !== null &&
        isUuid(blessingId) &&
        (await this.pages.decide(page.id, blessingId, status, this.clock.now()));

      if (!page || !isDecided) {
        throw new BlessingNotFoundError();
      }

      return this.settingsOf(page);
    });
  }

  /** Where the browser puts the family's QR image, straight into the private uploads bucket. */
  prepareQr(
    credential: FamilyCredential,
    bookingId: string,
    { contentType, sizeBytes }: SagunQrUploadInput,
  ): Promise<SagunQrUpload> {
    return this.asHost(credential, bookingId, async () => {
      const page = await this.savedPage(bookingId);
      const uploadId = randomUUID();
      const uploadUrl = await this.storage.presignUpload(
        qrUploadKey(page.organizationId, page.id, uploadId),
        contentType,
        sizeBytes,
      );

      return {
        uploadId,
        uploadUrl,
        uploadHeaders: { 'Content-Type': contentType },
        expiresAt: new Date(
          this.clock.now().getTime() + UPLOAD_EXPIRY_SECONDS * 1_000,
        ).toISOString(),
      };
    });
  }

  /**
   * The uploaded image checked and re-encoded as an event's images are (decision 963): nothing of
   * the original but its pixels, then published, and the one it replaces taken down.
   */
  completeQr(
    credential: FamilyCredential,
    bookingId: string,
    uploadId: string,
  ): Promise<AbroadSettings> {
    return this.asHost(credential, bookingId, async () => {
      const page = await this.savedPage(bookingId);
      const uploaded = isUuid(uploadId)
        ? qrUploadKey(page.organizationId, page.id, uploadId)
        : null;

      if (uploaded === null || (await this.storage.uploadSize(uploaded)) === null) {
        throw new SagunQrNotUploadedError();
      }

      const { data } = await reencodeImage(
        await this.storage.readUpload(uploaded),
        QR_IMAGE_LIMITS,
      );
      const published = qrImageKey(page.organizationId, page.id, uploadId);

      await this.storage.publish(published, data);
      await this.storage.removeUpload(uploaded);
      await this.replaceQr(page, published);

      return this.settingsOf({ ...page, sagunQrKey: published });
    });
  }

  removeQr(credential: FamilyCredential, bookingId: string): Promise<AbroadSettings> {
    return this.asHost(credential, bookingId, async () => {
      const page = await this.savedPage(bookingId);

      await this.replaceQr(page, null);

      return this.settingsOf({ ...page, sagunQrKey: null });
    });
  }

  private async replaceQr(page: PageRow, next: string | null): Promise<void> {
    await this.pages.setQr(page.id, next);

    if (page.sagunQrKey !== null && page.sagunQrKey !== next) {
      await this.storage.removePublished(page.sagunQrKey);
    }
  }

  /** The page, which a QR image needs to have been saved once to belong to. */
  private async savedPage(bookingId: string): Promise<PageRow> {
    const page = await this.pages.ofBooking(bookingId);

    if (!page) {
      throw new AbroadPageClosedError();
    }

    return page;
  }

  private async settingsOf(page: PageRow): Promise<AbroadSettings> {
    const blessings = forTheHost(await this.pages.blessingsOf(page.id));

    return {
      isOpen: page.isOpen,
      key: page.key,
      streamUrl: page.streamUrl,
      sagunNote: page.sagunNote,
      sagunQrUrl: page.sagunQrKey === null ? null : this.storage.publicUrlOf(page.sagunQrKey),
      blessings: blessings.map(({ createdAt, ...blessing }) => ({
        ...blessing,
        createdAt: createdAt.toISOString(),
      })),
    };
  }

  private async asHost<Result>(
    credential: FamilyCredential,
    bookingId: string,
    work: (opened: OpenedBooking) => Promise<Result>,
  ): Promise<Result> {
    return this.family.open(await this.family.callerOf(credential), bookingId, (opened) => {
      if (opened.access.role !== 'HOST') {
        throw new NotTheHostError();
      }

      return work(opened);
    });
  }
}
