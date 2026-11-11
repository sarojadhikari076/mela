import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE, languageOf, type Language } from '@mela/contracts';

import type { PrismaService } from '#core/database/prisma.service.js';

/** The language the browser chose before signing in, from the dashboard's cookie, if any. */
export function cookieLanguage(cookie: string | null | undefined): Language | null {
  const prefix = `${LANGUAGE_COOKIE}=`;
  const value = cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);

  return value === undefined ? null : languageOf(decodeURIComponent(value));
}

/**
 * A new account starts in the language its person signed up in (decision 442), so someone who
 * chose Nepali on the sign-in page gets a Nepali dashboard and a Nepali welcome. Run before the
 * welcome is queued. English is the column's default, so only another language is written.
 */
export async function adoptSignUpLanguage(
  prisma: PrismaService,
  userId: string,
  headers: Headers | undefined,
): Promise<void> {
  const language = cookieLanguage(headers?.get('cookie'));

  if (language && language !== DEFAULT_LANGUAGE) {
    await prisma.user.update({ where: { id: userId }, data: { language } });
  }
}
