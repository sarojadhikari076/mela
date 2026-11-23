import { vouchedHeaders } from '@mela/ui/edge-proxy';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Only the API calls Next proxies on, vouched for so the API counts each by the phone's address
 * and not this app's host (decision 589). A gate's phones share one limit otherwise.
 */
export function proxy(request: NextRequest) {
  return NextResponse.next({
    request: { headers: vouchedHeaders(request.headers, process.env.EDGE_PROXY_SECRET, 'door') },
  });
}

export const config = { matcher: '/v1/:path*' };
