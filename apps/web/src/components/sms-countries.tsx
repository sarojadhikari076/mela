'use client';

import type { SmsCountry } from '@mela/contracts';
import { createContext, use, type ReactNode } from 'react';

const SmsCountries = createContext<readonly SmsCountry[]>([]);

export type SmsCountriesProviderProps = { countries: readonly SmsCountry[]; children: ReactNode };

/**
 * Where this deployment can text, from the capabilities (decision 780), for the buyer forms that
 * offer a mobile. Empty means email only: a buyer is never offered SMS that can't be sent.
 */
export function SmsCountriesProvider({ countries, children }: SmsCountriesProviderProps) {
  return <SmsCountries value={countries}>{children}</SmsCountries>;
}

export function useSmsCountries(): readonly SmsCountry[] {
  return use(SmsCountries);
}
