'use client';

import { Heading, Paragraph } from '@heroui/react';
import { languageOf, type HouseholdInvitation } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';

import { digits } from '../lib/palace-dates';

export type HouseholdPassProps = {
  pass: NonNullable<HouseholdInvitation['pass']>;
  householdName: string;
};

/**
 * The household's pass for the gate (doc 22, P2c; decision 931): one QR for everyone it invites,
 * scanned once with "how many?", and the code beneath it for a cracked screen. The door sees the
 * pass and its number, never the household's name (decision 932). Dark on white whatever the
 * theme, because scanners need the contrast; the SVG is Mela's own, rendered by the API.
 */
export function HouseholdPass({ pass, householdName }: HouseholdPassProps) {
  const t = useTranslations('invitation');
  const language = languageOf(useLocale());

  return (
    <section
      aria-labelledby="household-pass"
      className="flex flex-col items-center gap-3 rounded-2xl border border-separator p-4 text-center"
    >
      <Heading className="text-lg font-semibold" id="household-pass" level={2}>
        {t('passTitle')}
      </Heading>
      <div
        aria-label={t('passQr', { household: householdName })}
        className="w-full max-w-64 overflow-hidden rounded-lg bg-white"
        dangerouslySetInnerHTML={{ __html: pass.qrSvg }}
        role="img"
      />
      <Paragraph className="font-mono text-lg tracking-widest">{pass.code}</Paragraph>
      <Paragraph size="sm">
        {t('passAdmits', { admits: pass.admits, shown: digits(pass.admits, language) })}
      </Paragraph>
      <Paragraph className="text-muted" size="xs">
        {t('passHint')}
      </Paragraph>
    </section>
  );
}
