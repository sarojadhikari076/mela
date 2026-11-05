import { safeReturnPath } from '@ticketpulse/contracts';
import { NextResponse, type NextRequest } from 'next/server';

import { nextQuery } from '../../lib/invitation-link';

/**
 * Where links in team emails land. Makes the email's organisation active, then opens the page, so
 * someone on two teams doesn't land on Not found. Done on the server, so it's one redirect with no
 * page in between. Doc 14, decision 284.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl;
  const organizationId = searchParams.get('org') ?? '';
  const to = safeReturnPath(searchParams.get('to') ?? undefined) ?? '/';
  const here = `/switch?${new URLSearchParams({ org: organizationId, to }).toString()}`;
  const signIn = () => NextResponse.redirect(new URL(`/sign-in${nextQuery(here)}`, origin), 303);
  const cookie = request.headers.get('cookie');

  if (!cookie) {
    return signIn();
  }

  const reply = await fetch(`${process.env.API_URL ?? ''}/v1/auth/organization/set-active`, {
    method: 'POST',
    headers: { cookie, origin, 'content-type': 'application/json' },
    body: JSON.stringify({ organizationId }),
    cache: 'no-store',
  });

  if (reply.status === 401) {
    return signIn();
  }

  // Not on that team any more leaves the current one active, and the page says what's missing.
  const response = NextResponse.redirect(new URL(to, origin), 303);

  for (const setCookie of reply.headers.getSetCookie()) {
    response.headers.append('set-cookie', setCookie);
  }

  return response;
}
