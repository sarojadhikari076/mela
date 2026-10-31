# 04. UX & Design System

## Design goal

**Calm for organisers, exciting for fans, invisible at checkout.**

TicketPulse should feel like a well-made physical ticket: tactile, confident and a little bit special. It should not look like an admin template.

## Principles

1. **One primary action per screen.**
2. **Show the real price immediately.** Never surprise anyone.
3. **Design the worst moment first:** a declined card, a sold-out ticket, a failed scan, an empty dashboard.
4. **Speed is a feature.** Optimistic UI where safe, skeletons that match the layout, instant navigation.
5. **Every state is designed:** empty, loading, error, partial, success.
6. **Respect people's attention.** Urgency cues are only ever true.

## Visual direction

**Owner's constraint:** stay close to HeroUI's default look, which already looks good. Set the direction through a few tokens (accent, radius, fonts) and strong event imagery, not by restyling components. Where the table below asks for more than that, this constraint wins.

| Element | Direction |
|---|---|
| Personality | Warm, editorial, confident, festival-poster energy on public pages |
| Signature motif | The ticket stub: perforated edge, notch, tear-off moment on confirmation |
| Base palette | Warm off-white paper, deep ink, restrained warm greys |
| Accent | One vivid "pulse" colour, used sparingly for primary actions |
| Display type | An expressive variable grotesk, such as Bricolage Grotesque |
| Body type | Inter or Geist for clarity in dense data |
| Numbers | Tabular figures in all prices and tables |
| Corners | Soft but not bubbly, with a consistent radius scale |
| Elevation | Thin borders first, with shadows reserved for overlays |
| Imagery | Large organiser photography on event pages |
| Dark mode | Full support in dashboard and scanner, following the system on storefront |

**Avoid:** purple gradients, glassmorphism everywhere, generic hero illustrations, stock dashboard card grids, and icons in coloured circles.

## Theming

HeroUI 3 is themed through CSS variables, so tokens live in `packages/ui/theme.css`.

```css
:root {
  --background: oklch(0.98 0.006 85);
  --foreground: oklch(0.20 0.012 60);
  --surface: oklch(1 0 0);
  --accent: oklch(0.64 0.21 35);
  --radius: 0.75rem;
}
```

These values are a starting point, to be refined during Phase 0 design exploration.

**Organiser branding:** each organiser picks a brand colour. The system derives a full accessible scale in OKLCH and adjusts it until text contrast passes AA, so no organiser can publish an unreadable page.

## Motion

Motion must explain something. Use short durations of 150-250ms, and honour `prefers-reduced-motion`. Use React View Transitions for route changes.

Moments worth investing in:

- Ticket selection: quantity changes roll the total smoothly.
- Hold created: a timer appears calmly.
- Purchase success: the ticket prints and tears off.
- Scanner: instant full-screen green or red with distinct haptics and sound.

## Buyer experience

### Event page

- Mobile: full-bleed image, title, date, place, all-in "from" price, sticky "Get tickets" bar.
- Desktop: two columns, with a sticky ticket panel.
- Sections: tickets, about, lineup or timetable, location, FAQs, organiser, refund policy.

### Checkout

One page, in three short steps: **Tickets → Details → Pay.**

- Total always visible, in a sticky summary.
- Express pay first: Apple Pay and Google Pay.
- Guest by default, with no forced account.
- Details are saved in the session, and survive a refresh.
- Email typo detection.
- Inline validation on blur, and errors explain how to fix them.
- A timer appears only once a hold exists, with a warning before expiry.

### Payment plan selector

Shown as a real choice, not fine print:

```
Pay in full                         £132.00
Pay monthly                  £33 today, then
  4 payments of £24.75 · Last payment 1 June · Total £132.00
```

Show every date before payment. If a plan costs more, show exactly how much.

### Tickets

A beautiful ticket view that works offline after first load, with screen brightness guidance, add-to-calendar and clear entry information.

## Organiser experience

### Navigation

```
Home (needs attention, upcoming events)
Events
  └ Event: Overview · Tickets · Page · Orders · Attendees · Promotions
           · Seating · Door · Reports · Settings
Audience
Finance
Team
Settings
```

### Key patterns

| Pattern | Use |
|---|---|
| Command palette | `⌘K` to jump to any order, attendee or event |
| Setup checklist | Guides a new organiser through publishing |
| Live page preview | Side-by-side editing of the event page |
| Slide-over panels | Order details without losing the table position |
| Saved table views | Filters and columns persist per user |
| Inline edit | Capacity and price updates in the table |
| Undo toast | For safe reversible actions |
| Confirm by typing | Only for destructive bulk actions, such as cancelling an event |

HeroUI's Command, DataGrid and Filters components are paid Pro items, so build these with `cmdk`, TanStack Table and our own filter bar on top of the free primitives.

### Dashboard home

It should answer in five seconds: How are sales? Do I need to do anything? When is my next event? Lead with a sentence, such as "142 tickets sold this week, up 18%", and then a chart.

## Scanner experience

- One-handed, thumb reachable, high contrast, usable in sunlight and at night.
- Full-screen result, readable from arm's length.
- Clear offline indicator and last-sync time.
- Duplicate scans show when and where the first entry happened.

## Content voice

Plain, warm, human. Write "Your card was declined. Try another card or contact your bank", not "Payment error 402".

| Instead of | Write |
|---|---|
| Submit | Pay £132.00 |
| Error occurred | We couldn't reach the server. Your card hasn't been charged. |
| No data | No orders yet. Share your event link to start selling. |

## Accessibility

- WCAG 2.2 AA on buyer journeys. HeroUI's React Aria foundation helps, but doesn't finish the job.
- Full keyboard flows, and visible focus states.
- Touch targets of at least 44px.
- Status never shown by colour alone.
- Automated checks with axe in Playwright, plus manual VoiceOver passes on checkout.

## Design process

1. **Phase 0:** a moodboard of real ticketing sites, and the owner picks a direction.
2. Apply it as a small set of tokens on top of HeroUI's defaults.
3. Build screens directly in code, using Storybook for shared components.
4. Run each major flow through `/web-design-guidelines` and a real phone before marking it verified.
5. Test checkout with five real people before M2.
