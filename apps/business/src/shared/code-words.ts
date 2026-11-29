import { codeWordsOf } from '@mela/native/contact-code';
import { useTranslations } from 'use-intl';

/** Mela Business's words for the code steps both apps share (`@mela/native/contact-code`). */
export function useCodeWords() {
  return codeWordsOf(useTranslations('signIn'), useTranslations('countryNames'));
}
