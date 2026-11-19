import { includesLine, START_PAGE_HREFS, START_PAGE_LINES } from '@mela/contracts';
import { NextResponse, type NextRequest } from 'next/server';

import { getPreferences } from '../../lib/server/account';
import { getActiveMembership } from '../../lib/server/session';

/**
 * Where signing in lands when nothing asked for a page: the one the person chose to open on
 * (decision 845), if the organisation they're in has it, and Home otherwise. Home stays Home: the
 * sidebar's Home always opens it, whatever was chosen here.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const home = new URL('/', request.nextUrl.origin);
  const [preferences, organization] = await Promise.all([
    getPreferences().catch(() => null),
    getActiveMembership().catch(() => null),
  ]);

  if (!preferences || !organization) {
    return NextResponse.redirect(home, 303);
  }

  const line = START_PAGE_LINES[preferences.startPage];
  const isOffered = line === null || includesLine(organization.offers, line);

  return NextResponse.redirect(
    isOffered ? new URL(START_PAGE_HREFS[preferences.startPage], home) : home,
    303,
  );
}
