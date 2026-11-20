import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { NATIVE_APP_HEADER, parseNativeAppHeader } from '@mela/contracts';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { EnvService } from '../config/env.service.js';

const REQUEST_ID_HEADER = 'x-request-id';

/** What the request serializer below is given, of which it keeps four fields. */
type LoggedRequest = {
  id: unknown;
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
};

/** The native app that sent a request, as it named itself, and only if it named itself properly. */
function nativeAppOf({ headers }: LoggedRequest): string | undefined {
  const header = headers[NATIVE_APP_HEADER];

  return typeof header === 'string' && parseNativeAppHeader(header) ? header : undefined;
}

const SAFE_REQUEST_ID = /^[\w-]{1,128}$/;

/** Keeps a caller's id when it's safe to log, and returns it so requests can be correlated. */
function assignRequestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const requestId =
    typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  res.setHeader(REQUEST_ID_HEADER, requestId);

  return requestId;
}

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [EnvService],
      useFactory: (env: EnvService) => ({
        pinoHttp: {
          level: env.get('LOG_LEVEL'),
          genReqId: assignRequestId,
          // Logs never carry credentials or personal data. See docs/11-engineering-standards.md.
          redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
          serializers: {
            /**
             * The path, never the query string, and no address. pino-http's default serializer
             * logs `url` whole plus `remoteAddress`, and the organiser search boxes put buyer
             * names and email addresses in `q`, so `/orders?q=ada@example.com` would write a
             * buyer's address into every log line for that request. An IP is personal data too,
             * so the rule above rules it out as well; a request is followed by its id instead.
             */
            req: (req: LoggedRequest) => ({
              id: req.id,
              method: req.method,
              url: req.url.split('?')[0],
              // Which app and version sent it (decision 975), so a fault can be traced to a build.
              app: nativeAppOf(req),
            }),
          },
          ...(env.get('NODE_ENV') === 'development' && {
            transport: { target: 'pino-pretty', options: { singleLine: true } },
          }),
        },
      }),
    }),
  ],
})
export class LoggingModule {}
