/** Read on the server, so the page doesn't flash the other view on reload. */
export const EVENTS_VIEW_COOKIE = 'events_view';

export type EventsView = 'cards' | 'table';
