'use client';

import { SMS_COUNTRY_CODES, SMS_DIAL_CODES } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

/** The seven countries Mela texts, Nepal first, each with its dialling code, for a select. */
export function useSmsCountryOptions() {
  const names = useTranslations('countryNames');

  return useMemo(
    () =>
      SMS_COUNTRY_CODES.map((code) => ({
        value: code,
        label: `${names(code)} +${SMS_DIAL_CODES[code]}`,
      })),
    [names],
  );
}
