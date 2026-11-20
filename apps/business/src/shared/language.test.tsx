import { describe, expect, it, jest } from '@jest/globals';
import type { Language } from '@mela/contracts';
import { renderHook } from '@testing-library/react-native';

import { useReadingLanguage } from './language';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Asia/Kathmandu' }],
}));

type Props = { language: Language | null };

describe('the language the app reads in', () => {
  it("is the phone's until an account says, then the account's", async () => {
    const { result, rerender } = await renderHook(
      ({ language }: Props) => useReadingLanguage(language),
      { initialProps: { language: null } },
    );

    expect(result.current).toBe('en');

    await rerender({ language: 'ne' });

    expect(result.current).toBe('ne');
  });

  it("keeps the last account's while the next account's is on its way, as a switch lands", async () => {
    const { result, rerender } = await renderHook(
      ({ language }: Props) => useReadingLanguage(language),
      { initialProps: { language: 'ne' } },
    );

    await rerender({ language: null });

    expect(result.current).toBe('ne');

    await rerender({ language: 'en' });

    expect(result.current).toBe('en');
  });
});
