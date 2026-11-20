import { Module } from '@nestjs/common';

import { FamilyAccessModule } from '../hosts/index.js';

import { GiftsController } from './api/gifts.controller.js';
import { GiftSeal } from './application/gift-seal.js';
import { GiftTable } from './application/gift-table.service.js';
import { GiftsPrivacy } from './application/gifts-privacy.js';
import { Ledger } from './application/ledger.service.js';
import { GiftsRepository } from './infrastructure/gifts.repository.js';

/**
 * The sagun ledger (doc 22, P2d; decision 950): gifts received at a family's functions and what
 * the family gave, written at the gift table and read by the family alone. Its routes answer to the
 * family's proof through `hosts`' `FamilyAccessModule`, never to a venue role.
 */
@Module({
  imports: [FamilyAccessModule],
  controllers: [GiftsController],
  providers: [GiftSeal, GiftTable, GiftsPrivacy, GiftsRepository, Ledger],
})
export class GiftsModule {}

/**
 * What the privacy module reaches of the ledger: the family's copy of it and its erasure, by a
 * number the family proved (decisions 801 and 957). No routes.
 */
@Module({
  providers: [GiftSeal, GiftsPrivacy, GiftsRepository],
  exports: [GiftsPrivacy],
})
export class GiftsPrivacyModule {}
