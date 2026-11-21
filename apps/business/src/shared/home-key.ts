/**
 * Everything the organiser's Home reads, which a live signal makes stale, and so does anything
 * that changes an order, wherever it's done (decisions 1009 and 1010).
 */
export const homeKey = (organizationId: string) => ['organiser-home', organizationId] as const;
