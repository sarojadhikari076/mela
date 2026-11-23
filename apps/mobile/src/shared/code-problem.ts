import type { Attempt } from '@mela/api-client';
import { useTranslations } from 'use-intl';

type CodeWords = { wrongCode: string; tooFast: string; unreachable: string; notTextable: string };

/** What a refused code says, in the reader's words: sign-in's, Find my tickets', a family's. */
export function useCodeWords(): CodeWords {
  const code = useTranslations('code');
  const signIn = useTranslations('signIn');

  return {
    wrongCode: code('wrongCode'),
    tooFast: code('tooFast'),
    unreachable: code('unreachable'),
    notTextable: signIn('notTextable'),
  };
}

/**
 * What a refused code request or code says to the person: too many tries, a number Mela can't
 * text, a code that didn't work, or no answer at all. Null when it went through.
 */
export function codeProblem(result: Attempt<unknown>, words: CodeWords): string | null {
  if (result.ok) {
    return null;
  }

  if (result.status === null || result.status >= 500) {
    return words.unreachable;
  }

  if (result.status === 429) {
    return words.tooFast;
  }

  return result.code === 'PHONE_NOT_TEXTABLE' ? words.notTextable : words.wrongCode;
}
