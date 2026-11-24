import { HttpStatus, Logger, NotFoundException, type ArgumentsHost } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { DomainError } from '../errors/domain-error.js';

import { ProblemDetailsFilter } from './problem-details.filter.js';

class SoldOutError extends DomainError {
  readonly code = 'INSUFFICIENT_CAPACITY';
  readonly status = 409;
  readonly title = 'Not enough tickets left';
}

function respondTo(exception: unknown) {
  const response = {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    setHeader: vi.fn().mockReturnThis(),
  };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ id: 'request-1' }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  new ProblemDetailsFilter().catch(exception, host);

  return {
    status: response.status.mock.calls[0]?.[0] as number,
    contentType: response.type.mock.calls[0]?.[0] as string,
    body: response.json.mock.calls[0]?.[0] as Record<string, unknown>,
    headers: Object.fromEntries(response.setHeader.mock.calls as [string, string][]),
  };
}

describe('ProblemDetailsFilter', () => {
  it('maps a domain error, keeping its code, detail and meta', () => {
    const { status, contentType, body } = respondTo(
      new SoldOutError('Only 2 Weekend Passes remain.', { available: 2 }),
    );

    expect(status).toBe(409);
    expect(contentType).toBe('application/problem+json');
    expect(body).toEqual({
      type: 'https://melatickets.com/errors/insufficient-capacity',
      title: 'Not enough tickets left',
      status: 409,
      code: 'INSUFFICIENT_CAPACITY',
      detail: 'Only 2 Weekend Passes remain.',
      requestId: 'request-1',
      meta: { available: 2 },
    });
  });

  it('maps a Nest HTTP exception', () => {
    const { status, body } = respondTo(new NotFoundException());

    expect(status).toBe(404);
    expect(body).toMatchObject({ code: 'NOT_FOUND', title: 'Not Found', requestId: 'request-1' });
  });

  it('lists each failed field for a validation error', () => {
    const { error } = z.object({ name: z.string() }).safeParse({});
    const { status, body } = respondTo(new ZodValidationException(error));

    expect(status).toBe(422);
    expect(body).toMatchObject({
      code: 'VALIDATION_FAILED',
      meta: { fields: [{ path: 'name', message: expect.any(String) as string }] },
    });
  });

  it('answers a lock the database gave up waiting for as busy, with when to try again (1072)', () => {
    const timeout = new Error('canceling statement due to lock timeout', {
      cause: { code: '55P03' },
    });
    const { status, body, headers } = respondTo(timeout);

    expect(status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(body).toMatchObject({ code: 'DATABASE_BUSY' });
    expect(headers).toEqual({ 'Retry-After': '1' });
  });

  it('never leaks the message of an unexpected error', () => {
    const { status, body } = respondTo(new Error('connection to db.internal:5432 failed'));

    expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(body).toMatchObject({ code: 'INTERNAL_ERROR', title: 'Something went wrong' });
    expect(JSON.stringify(body)).not.toContain('db.internal');
  });
});
