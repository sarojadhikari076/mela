import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('TicketPulse API')
    .setVersion('1')
    .addCookieAuth('better-auth.session_token')
    .build();

  return cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));
}
