import { updateMeSchema } from '@mela/contracts';
import { z } from 'zod';

/**
 * A person's name, held to the rule `PATCH /v1/me` holds it to, so the forms that ask for one
 * (sign-up's name step, Profile) can't drift from the API.
 */
export const nameSchema = z.object({ name: updateMeSchema.shape.name.unwrap() });

export type NameValues = z.infer<typeof nameSchema>;
