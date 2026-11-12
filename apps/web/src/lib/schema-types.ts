import type { EventType } from '@mela/contracts';

/**
 * schema.org's most specific type for each kind of event (decision 530). A gig and a club night are
 * music; a festival is a Festival, which search engines show with its dates; the rest have types of
 * their own, and "something else" stays an Event.
 */
const SCHEMA_TYPES: Record<EventType, string> = {
  FESTIVAL: 'Festival',
  GIG: 'MusicEvent',
  CLUB_NIGHT: 'MusicEvent',
  CONFERENCE: 'BusinessEvent',
  THEATRE: 'TheaterEvent',
  SPORT: 'SportsEvent',
  COMMUNITY: 'SocialEvent',
  OTHER: 'Event',
};

export const schemaTypeOf = (type: EventType) => SCHEMA_TYPES[type];
