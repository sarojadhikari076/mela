export type CalendarView = 'month' | 'halls';

/** What the person has chosen to see; the month itself is the route's. */
export type CalendarChoice = {
  /** The AD day chosen, `YYYY-MM-DD`. */
  selected: string;
  /** A hall's id, or null for every hall. */
  hall: string | null;
  view: CalendarView;
  saaitOnly: boolean;
};
