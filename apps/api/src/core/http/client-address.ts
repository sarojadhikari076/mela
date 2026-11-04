import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { EnvService } from '../config/env.service.js';

/**
 * Written by the API on every request, from the address Express worked out. Better Auth reads only
 * this, so its limits and ours count the same client, and nobody can send it themselves.
 */
export const CLIENT_ADDRESS_HEADER = 'x-ticketpulse-client-address';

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

export function useClientAddress(app: INestApplication): void {
  const express = app.getHttpAdapter().getInstance() as {
    set: (key: string, value: unknown) => void;
  };

  express.set('trust proxy', trustedProxies(app.get(EnvService).get('TRUSTED_PROXIES')));
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.headers[CLIENT_ADDRESS_HEADER] = request.ip ?? '';
    next();
  });
}
