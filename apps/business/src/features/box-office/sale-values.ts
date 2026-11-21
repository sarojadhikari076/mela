import {
  BOX_OFFICE_BUYER_NAME_MAX_LENGTH,
  DOOR_PAYMENTS,
  phoneSchema,
  SMS_COUNTRY_CODES,
} from '@mela/contracts';
import type { useTranslations } from 'use-intl';
import { z } from 'zod';

type SellWords = ReturnType<typeof useTranslations<'boxOffice'>>;

/** How it was paid and, all of it optional, who bought (decision 458), in the seller's words. */
export const saleFormSchema = (t: SellWords) =>
  z.object({
    payment: z.enum(DOOR_PAYMENTS),
    firstName: z.string().trim().max(BOX_OFFICE_BUYER_NAME_MAX_LENGTH, t('buyer.tooLong')),
    lastName: z.string().trim().max(BOX_OFFICE_BUYER_NAME_MAX_LENGTH, t('buyer.tooLong')),
    email: z
      .string()
      .trim()
      .refine((email) => email === '' || z.email().safeParse(email).success, t('buyer.badEmail')),
    phone: z
      .string()
      .trim()
      .refine((phone) => phone === '' || phoneSchema.safeParse(phone).success, t('buyer.badPhone')),
    phoneCountry: z.enum(SMS_COUNTRY_CODES),
  });

export type SaleValues = z.infer<ReturnType<typeof saleFormSchema>>;
