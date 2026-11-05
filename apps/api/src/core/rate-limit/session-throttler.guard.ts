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
    // `@nestjs/throttler` types this parameter as `Record<string, unknown>`, while what it passes
    // is an Express request. `Record<string, unknown>` is not a supertype of `Request`, so there is
    // no narrowing that gets from one to the other; the alternative is reading `headers` back out
    // as `unknown` and type-guarding a shape we already know. This is the only cast of its kind in
    // shipped code, and it stays until the library's signature is accurate.
    // eslint-disable-next-line no-restricted-syntax -- forced by @nestjs/throttler's signature
    const { headers, ip } = request as unknown as Pick<Request, 'headers' | 'ip'>;
    const session = SESSION_COOKIE.exec(headers.cookie ?? '')?.[1];

    return Promise.resolve(session ?? ip ?? 'unknown');
  }
}
