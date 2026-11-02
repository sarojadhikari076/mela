import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

const SESSION_COOKIE = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=([^;]+)/;

/**
 * Pages render on the Next server, so every organiser can arrive from one address. A session tells
 * them apart, and anyone without one is counted by address, as a buyer calling directly is.
 */
@Injectable()
export class SessionThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(request: Record<string, unknown>): Promise<string> {
    const { headers, ip } = request as unknown as Pick<Request, 'headers' | 'ip'>;
    const session = SESSION_COOKIE.exec(headers.cookie ?? '')?.[1];

    return Promise.resolve(session ?? ip ?? 'unknown');
  }
}
