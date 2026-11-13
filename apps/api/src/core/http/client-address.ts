import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { EnvService } from '../config/env.service.js';

/**
 * Written by the API on every request, from the address Express worked out. Better Auth reads only
 * this, so its limits and ours count the same client, and nobody can send it themselves.
 */
export const CLIENT_ADDRESS_HEADER = 'x-mela-client-address';

/**
 * `TRUSTED_PROXIES` is Express's `trust proxy`: empty trusts nobody, a number trusts that many hops,
 * and a list names addresses, ranges or `loopback`. Doc 10 says what each host needs.
 */
export function trustedProxies(value: string): boolean | number | string[] {
  const trimmed = value.trim();

  if (trimmed === '') {
    return false;
  }

  return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed.split(',').map((entry) => entry.trim());
}

/**
 * Sent by Mela's own Next apps when they proxy `/v1` on (decision 589), and by nothing else: it
 * is how the API tells a browser's call, which came through one more proxy, from a call made
 * straight to this host.
 */
export const EDGE_SECRET_HEADER = 'x-mela-edge-secret';

/**
 * The address one hop further back than `hops` trusted proxies would give.
 *
 * A browser reaches the API through the Next app's host and then the API's own edge, so its
 * address is two hops back, while a server-side read from the Next app is one. Trusting two hops
 * for everyone would let anyone who calls the API's host directly choose their own address, and
 * with it a fresh allowance on every limit. So the second hop is believed only on a request that
 * proved it came from the Next app.
 */
export function addressBeyond(forwardedFor: string | undefined, hops: number): string | null {
  const addresses = (forwardedFor ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const address = addresses.at(-1 - hops);

  return address !== undefined && isIP(address) !== 0 ? address : null;
}

function isFromEdge(given: string | string[] | undefined, secret: string | undefined): boolean {
  if (secret === undefined || typeof given !== 'string') {
    return false;
  }

  const [left, right] = [Buffer.from(given), Buffer.from(secret)];

  return left.length === right.length && timingSafeEqual(left, right);
}

export function useClientAddress(app: INestApplication): void {
  const express = app.getHttpAdapter().getInstance() as {
    set: (key: string, value: unknown) => void;
  };
  const env = app.get(EnvService);
  const trusted = trustedProxies(env.get('TRUSTED_PROXIES'));
  const secret = env.get('EDGE_PROXY_SECRET');

  express.set('trust proxy', trusted);
  app.use((request: Request, _response: Response, next: NextFunction) => {
    const forwardedFor = request.headers['x-forwarded-for'];
    const beyond =
      typeof trusted === 'number' &&
      typeof forwardedFor === 'string' &&
      isFromEdge(request.headers[EDGE_SECRET_HEADER], secret)
        ? addressBeyond(forwardedFor, trusted)
        : null;

    // Never past this point: it isn't the client's to read back from a log or an error.
    request.headers[EDGE_SECRET_HEADER] = undefined;

    if (beyond !== null) {
      // Express derives `ip` on each read; the limits and the audit log read it from here.
      Object.defineProperty(request, 'ip', { value: beyond, configurable: true });
    }

    request.headers[CLIENT_ADDRESS_HEADER] = request.ip ?? '';
    next();
  });
}
