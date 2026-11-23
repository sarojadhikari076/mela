import { describe, expect, it } from '@jest/globals';

import { startTabFor, tabsFor } from './tabs';

describe("the app's tabs", () => {
  it("gives a venue the palace's day, and no ticket tabs even where it sells them", () => {
    expect(tabsFor({ offers: 'BOTH', role: 'owner' })).toEqual({
      isVenue: true,
      sellsTickets: false,
      worksIssues: false,
      seesMoney: true,
    });
  });

  it('gives door staff at a ticketing organisation issues, and no orders or money', () => {
    expect(tabsFor({ offers: 'TICKETS', role: 'door_staff' })).toMatchObject({
      sellsTickets: false,
      worksIssues: true,
      seesMoney: false,
    });
  });
});

describe('the tab signing in opens on', () => {
  it('stays on Home for Home', () => {
    expect(startTabFor('HOME', { offers: 'VENUE', role: 'owner' })).toBeNull();
  });

  it("opens a venue's bookings", () => {
    expect(startTabFor('BOOKINGS', { offers: 'VENUE', role: 'event_manager' })).toBe('/bookings');
  });

  it('opens Events for someone who reads the orders', () => {
    expect(startTabFor('EVENTS', { offers: 'TICKETS', role: 'admin' })).toBe('/events');
  });

  it("stays on Home where the organisation in use hasn't the page", () => {
    expect(startTabFor('CALENDAR', { offers: 'TICKETS', role: 'owner' })).toBeNull();
    expect(startTabFor('EVENTS', { offers: 'VENUE', role: 'owner' })).toBeNull();
  });

  it("stays on Home where the app doesn't show the page as a tab", () => {
    expect(startTabFor('EVENTS', { offers: 'BOTH', role: 'owner' })).toBeNull();
    expect(startTabFor('EVENTS', { offers: 'TICKETS', role: 'door_staff' })).toBeNull();
  });

  it('stays on Home with no organisation', () => {
    expect(startTabFor('EVENTS', null)).toBeNull();
  });
});
