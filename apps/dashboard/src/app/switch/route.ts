import { safeReturnPath } from '@mela/contracts';
import { NextResponse, type NextRequest } from 'next/server';

import { nextQuery } from '../../lib/auth-params';

/**
 * Where links in team emails land. Makes the email's organisation active, then opens the page, so
 * someone on two teams doesn't land on Not found (decision 284).
 *
 * A GET only switches when the browser says nobody else's site sent it: opened from a mail app, a
 * bookmark or this app itself. Anything else, a webmail link included, is asked first on
 * `/switch/confirm`, whose button posts here, so another site can't flip the team a person is
 * working in behind their back (decision 734).
 */
const TRUSTED_ARRIVALS = new Set(['same-origin', 'none']);

type Switch = { organizationId: string; to: string };

function readSwitch(values: URLSearchParams | FormData): Switch {
  const org = values.get('org');
  const to = values.get('to');

  return {
    organizationId: typeof org === 'string' ? org : '',
    to: safeReturnPath(typeof to === 'string' ? to : undefined) ?? '/',
  };
}

function query({ organizationId, to }: Switch): string {
  return new URLSearchParams({ org: organizationId, to }).toString();
}

async function switchTo(request: NextRequest, wanted: Switch): Promise<NextResponse> {
  const { origin } = request.nextUrl;
  const here = `/switch?${query(wanted)}`;
  const signIn = () => NextResponse.redirect(new URL(`/sign-in${nextQuery(here)}`, origin), 303);
  const cookie = request.headers.get('cookie');

  if (!cookie) {
    return signIn();
  }

  const reply = await fetch(`${process.env.API_URL ?? ''}/v1/auth/organization/set-active`, {
    method: 'POST',
    headers: { cookie, origin, 'content-type': 'application/json' },
    body: JSON.stringify({ organizationId: wanted.organizationId }),
    cache: 'no-store',
  });

  if (reply.status === 401) {
    return signIn();
  }

  // Not on that team any more leaves the current one active, and the page says what's missing.
  const response = NextResponse.redirect(new URL(wanted.to, origin), 303);

  for (const setCookie of reply.headers.getSetCookie()) {
    response.headers.append('set-cookie', setCookie);
  }

  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const wanted = readSwitch(request.nextUrl.searchParams);
  const arrival = request.headers.get('sec-fetch-site') ?? '';

  if (TRUSTED_ARRIVALS.has(arrival)) {
    return switchTo(request, wanted);
  }

  return NextResponse.redirect(
    new URL(`/switch/confirm?${query(wanted)}`, request.nextUrl.origin),
    303,
  );
}

/** The confirm page's button. Only this app's own pages may post here. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return new NextResponse(null, { status: 403 });
  }

  return switchTo(request, readSwitch(await request.formData()));
}
