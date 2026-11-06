import { applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { problemSchema } from '@ticketpulse/contracts';
import { createZodDto } from 'nestjs-zod';

/**
 * Every failure reply in the API is one RFC 9457 problem, written by
 * `problem-details.filter.ts` (doc 08). There is one DTO for it, because 24 controllers used to
 * wrap the same schema under 24 names, and the generated OpenAPI then carried 24 identical
 * schemas for readers to tell apart.
 */
export class ProblemDto extends createZodDto(problemSchema) {}

/** What `@nestjs/swagger`'s response decorators take, narrowed to the one DTO we pass them. */
type ProblemResponseArgs = { type: typeof ProblemDto.Output };

const RESPONSES = {
  unauthorized: ApiUnauthorizedResponse,
  forbidden: ApiForbiddenResponse,
  notFound: ApiNotFoundResponse,
  conflict: ApiConflictResponse,
  unprocessable: ApiUnprocessableEntityResponse,
  unavailable: ApiServiceUnavailableResponse,
  tooManyRequests: ApiTooManyRequestsResponse,
  /** 428, which a route with a required `If-Match` answers when the header is missing. */
  preconditionRequired: (options: ProblemResponseArgs) => ApiResponse({ status: 428, ...options }),
} as const;

export type ProblemKind = keyof typeof RESPONSES;

/**
 * Says which failures a controller or a route can answer with. Put the ones the whole controller
 * shares on the class, and a route's own on the route.
 */
export function ApiProblems(...kinds: readonly ProblemKind[]): ClassDecorator & MethodDecorator {
  return applyDecorators(...kinds.map((kind) => RESPONSES[kind]({ type: ProblemDto.Output })));
}
