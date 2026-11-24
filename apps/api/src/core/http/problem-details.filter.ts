import type { Problem } from '@mela/contracts';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import * as Sentry from '@sentry/nestjs';
import type { Request, Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { ZodError } from 'zod';

import { isLockTimeout } from '../database/prisma-errors.js';
import { DomainError } from '../errors/domain-error.js';

const PROBLEM_TYPE_BASE = 'https://melatickets.com/errors';

/** A lock wait gave up after `lock_timeout`; a second later the holder has usually committed. */
const BUSY_RETRY_SECONDS = 1;

type ProblemBody = Omit<Problem, 'type' | 'requestId'>;

/**
 * The one place errors become RFC 9457 responses. See docs/08-api-design.md.
 *
 * It reports to Sentry itself rather than letting `SentryGlobalFilter` do it, because two global
 * filters would make the order between them decide what a client sees. A 4xx is the client being
 * told something, so only a 5xx is reported.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: string }>();
    const body = this.toProblem(exception);

    if (body.code === 'DATABASE_BUSY') {
      // Contention, not a fault: said once in the log, and the client is told when to come back.
      this.logger.warn({ err: exception, method: request.method }, 'Gave up waiting for a lock');
      http.getResponse<Response>().setHeader('Retry-After', String(BUSY_RETRY_SECONDS));
    } else if (body.status >= 500) {
      this.logger.error(exception);
      // The path itself carries ids, which would make every error its own group, so the method
      // and our own code are the tags and Sentry names the transaction from the route.
      Sentry.captureException(exception, { tags: { method: request.method, code: body.code } });
    }

    const problem: Problem = {
      type: `${PROBLEM_TYPE_BASE}/${body.code.toLowerCase().replaceAll('_', '-')}`,
      ...body,
      ...(request.id && { requestId: request.id }),
    };

    http.getResponse<Response>().status(body.status).type('application/problem+json').json(problem);
  }

  private toProblem(exception: unknown): ProblemBody {
    if (exception instanceof DomainError) {
      return {
        title: exception.title,
        status: exception.status,
        code: exception.code,
        ...(exception.detail && { detail: exception.detail }),
        ...(exception.meta && { meta: exception.meta }),
      };
    }

    if (exception instanceof ZodValidationException) {
      return validationProblem(exception.getZodError());
    }

    if (exception instanceof ThrottlerException) {
      return {
        title: 'That was a lot of requests. Wait a moment, then try again.',
        status: HttpStatus.TOO_MANY_REQUESTS,
        code: 'TOO_MANY_REQUESTS',
      };
    }

    if (exception instanceof HttpException) {
      const title = HttpStatus[exception.getStatus()] ?? 'ERROR';

      return {
        title: title
          .toLowerCase()
          .split('_')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' '),
        status: exception.getStatus(),
        code: title,
      };
    }

    if (isLockTimeout(exception)) {
      return {
        title: 'Busy right now. Try again in a moment.',
        status: HttpStatus.SERVICE_UNAVAILABLE,
        code: 'DATABASE_BUSY',
      };
    }

    return {
      title: 'Something went wrong',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
    };
  }
}

function validationProblem(error: unknown): ProblemBody {
  const issues = error instanceof ZodError ? error.issues : [];

  return {
    title: 'The request is not valid',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    code: 'VALIDATION_FAILED',
    meta: {
      fields: issues.map(({ path, message }) => ({ path: path.join('.'), message })),
    },
  };
}
