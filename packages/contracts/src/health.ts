import { z } from 'zod';

export const livenessSchema = z.object({ status: z.literal('ok') });

export type Liveness = z.infer<typeof livenessSchema>;

export const dependencyStatusSchema = z.enum(['up', 'down']);

export type DependencyStatus = z.infer<typeof dependencyStatusSchema>;

export const readinessSchema = z.object({
  status: z.enum(['ready', 'unavailable']),
  version: z.string(),
  checkedAt: z.iso.datetime(),
  checks: z.object({
    database: dependencyStatusSchema,
    redis: dependencyStatusSchema,
  }),
  worker: z.object({
    status: z.enum(['running', 'stopped']),
    lastHeartbeatAt: z.iso.datetime().nullable(),
  }),
});

export type Readiness = z.infer<typeof readinessSchema>;
