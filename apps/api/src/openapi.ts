import 'reflect-metadata';

import { writeFileSync } from 'node:fs';

import { NestFactory } from '@nestjs/core';

import { applyApiPrefix } from './core/http/configure-http-app.js';
import { createOpenApiDocument } from './core/http/openapi.js';
import { HttpAppModule } from './http-app.module.js';

const [outputPath] = process.argv.slice(2);

if (!outputPath) {
  throw new Error('Usage: node dist/openapi.js <output-path>');
}

// Preview mode reads the routes without connecting to anything, so this runs anywhere.
const app = await NestFactory.create(HttpAppModule, { preview: true, logger: false });

applyApiPrefix(app);
writeFileSync(outputPath, `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`);

process.exit(0);
