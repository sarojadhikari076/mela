'use client';

import { Heading, Paragraph } from '@heroui/react';
import type { AbroadPage } from '@mela/contracts';
import { useTranslations } from 'next-intl';

export type SagunCardProps = { sagun: NonNullable<AbroadPage['sagun']> };

/**
 * How to send sagun (decision 963): the family's own words and QR, and plainly that the money goes
 * to the family directly. Mela collects and forwards nothing (decisions 663 and 666).
 */
export function SagunCard({ sagun }: SagunCardProps) {
  const t = useTranslations('abroad.page.sagun');

  return (
    <section
      aria-labelledby="abroad-sagun"
      className="flex flex-col gap-3 rounded-2xl border border-separator p-4"
    >
      <Heading className="text-lg font-semibold" id="abroad-sagun" level={2}>
        {t('title')}
      </Heading>
      {sagun.note && <Paragraph className="whitespace-pre-line">{sagun.note}</Paragraph>}
      {sagun.qrUrl && (
        // A family's own image from Mela's storage, already re-encoded and sized; a plain `img`
        // so the code is shown at its own pixels, as a phone camera reads it best.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={t('qrAlt')}
          className="mx-auto w-full max-w-64 rounded-xl bg-white p-2"
          src={sagun.qrUrl}
        />
      )}
      <Paragraph className="text-muted" size="sm">
        {t('direct')}
      </Paragraph>
    </section>
  );
}
