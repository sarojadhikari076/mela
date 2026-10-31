import { z } from 'zod';

export const currentUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  activeOrganizationId: z.uuid().nullable(),
});

export type CurrentUser = z.infer<typeof currentUserSchema>;
