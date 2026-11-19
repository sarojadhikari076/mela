import { z } from 'zod';

import { organizationRoleSchema } from './organization.js';

/**
 * One organisation the signed-in person belongs to, as Account › Organisations lists it
 * (decision 848): enough to say whether they can leave it.
 */
export const myOrganizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  role: organizationRoleSchema,
  /** An organisation is never left without an owner, so its only owner can't leave. */
  isOnlyOwner: z.boolean(),
});

export const myOrganizationListSchema = z.object({ items: z.array(myOrganizationSchema) });

export type MyOrganization = z.infer<typeof myOrganizationSchema>;
export type MyOrganizationList = z.infer<typeof myOrganizationListSchema>;
