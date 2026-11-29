import { LANGUAGES, safeReturnPath } from '@mela/contracts';
import { NextResponse, type NextRequest } from 'next/server';

import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_MAX_AGE_SECONDS } from '../../i18n/language';

/**
 * Carries the storefront's language into the dashboard (decision 1125): someone following a
 * Nepali page's link to set up their business arrives at a Nepali sign-in, and an account made
 * there is Nepali. It sets only the signed-out language, which an account's own choice outranks
 * once signed in, and goes on to a page of the dashboard, never anywhere else.
 */
export function GET(request: NextRequest): NextResponse {
  const { searchParams } = request.nextUrl;
  const language = LANGUAGES.find((each) => each === searchParams.get('to'));
  const next = safeReturnPath(searchParams.get('next') ?? undefined) ?? '/';
  const response = NextResponse.redirect(new URL(next, request.nextUrl.origin));

  if (language) {
    response.cookies.set(LANGUAGE_COOKIE, language, {
      path: '/',
      maxAge: LANGUAGE_COOKIE_MAX_AGE_SECONDS,
      sameSite: 'lax',
    });
  }

  return response;
}
