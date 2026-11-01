/** Where a re-encoded image lives. Its public address is worked out from this, with no query. */
export function imageKey(organizationId: string, id: string): string {
  return `${organizationId}/${id}.webp`;
}
