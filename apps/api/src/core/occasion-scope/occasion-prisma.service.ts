import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import { scopeArgs } from '../scoping/scope-args.js';

import { OccasionContext } from './occasion-context.js';
import { OCCASION_MODELS } from './occasion-models.js';

function createOccasionClient(prisma: PrismaService, context: OccasionContext) {
  return prisma.$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          const field = OCCASION_MODELS[model];

          if (field === undefined) {
            throw new Error(`${model} is not an occasion's, so it can't use the occasion client`);
          }

          return query(
            scopeArgs(operation, args, {
              client: 'occasion client',
              field,
              value: context.occasionId,
              isRoot: field === 'id',
            }),
          );
        },
      },
    },
  });
}

type OccasionClient = ReturnType<typeof createOccasionClient>;

/** Hand this to a repository's writes that must succeed together, inside one function. */
export type OccasionTransaction = Parameters<Parameters<OccasionClient['$transaction']>[0]>[0];

/**
 * The only way a repository reaches a function's rows once the function is in context (ADR 0013).
 * No transaction spans this and the tenant client, as each refuses the other's models, so a step
 * that crosses them compensates, as `FunctionPasses.issue` does.
 */
@Injectable()
export class OccasionPrismaService {
  readonly client: OccasionClient;

  constructor(prisma: PrismaService, context: OccasionContext) {
    this.client = createOccasionClient(prisma, context);
  }
}
