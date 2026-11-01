/** After the end, the event couldn't publish at all, so saying so now beats failing later. */
export function isValidPublishTime(publishAt: Date, endsAt: Date, now: Date): boolean {
  return publishAt > now && publishAt < endsAt;
}
