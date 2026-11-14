# 04. UX & Design System

## Design goal

**Calm for organisers, exciting for fans, invisible at checkout.**

Mela should feel like a well-made physical ticket: tactile, confident and a little bit special. It should not look like an admin template.

## Principles

1. **One primary action per screen.**
2. **Show the real price immediately.** Never surprise anyone.
3. **Design the worst moment first:** a declined card, a sold-out ticket, a failed scan, an empty dashboard.
4. **Speed is a feature.** Optimistic UI where safe, skeletons that match the layout, instant navigation.
5. **Every state is designed:** empty, loading, error, partial, success.
6. **Respect people's attention.** Urgency cues are only ever true.

## Visual direction

**Owner's constraint:** stay close to HeroUI's default look, which already looks good. Set the direction through a few tokens and strong event imagery, not by restyling components.

**Every app uses HeroUI's Netflix preset,** by the owner's choice (doc 14, decision 074): near-black or light grey neutrals, one red accent and small corners. It comes from [HeroUI's theme builder](https://heroui.com/en/themes), and `packages/ui/theme.css` holds its values unchanged.

**Stage is now the storefront's type and layout,** modelled on [Shotgun's event pages](https://shotgun.live/en/cities/london): confident, with the organiser's artwork bringing the colour. We borrow the approach, not the brand, so no Shotgun assets or paid fonts.

| Element | Direction |
|---|---|
| Personality | Dark, confident, music-first. The artwork brings the colour |
| Base palette | The Netflix preset's neutrals, with no tint: `oklch(12%)` background and `oklch(21%)` surfaces in dark, `oklch(97%)` and white in light |
| Primary action | Red `oklch(58.14% 0.2349 27.99)` with white text, at 4.67:1. It's the only accent, so red never means "fine" or "ready": those states are neutral or green |
| Display type | Archivo at full width and weight, uppercase, on `h1` and `h2`. It's the closest free match to Shotgun's paid Monument Extended. Every app that draws the Stage theme loads the font's width axis (decision 423). A section's or card's heading under it takes `plain-heading`, which sets it in the body face |
| Body type | Space Grotesk |
| Nepali | Noto Sans Devanagari, behind both faces. Nepali has no capitals, so what Stage sets for them doesn't apply: on a page in Nepali, display headings are set at 1.2, not solid, so the marks above the headline bar and below the baseline clear the next line, and no letter is spaced, wider or tighter, because the bar joins a word's letters. It follows `:lang(ne)` in `apps/web/src/app/globals.css`, so nothing at a call site asks for it. A code in the mono face keeps its spacing, and a solid line that isn't a heading takes `[&:lang(ne)]:leading-[1.2]` (decision 617). The share cards set Nepali the same way |
| Numbers | Tabular figures in all prices and tables |
| Corners | `--radius` and `--field-radius` of `0.125rem`, which makes buttons and cards 6px and fields 2px, as the theme builder shows them |
| Elevation | Surface steps and thin borders, with shadows reserved for overlays |
| Imagery | Organiser artwork, beside the title on desktop and below it on phones |
| Fields | The preset's own: no border, and a fill. On anything raised (cards, drawers, dialogs, tables) they take `--default`, the fill of HeroUI's secondary variant, through tokens, so no field sets a variant. They're 36px beside a 36px button, and 40px below `md`, where buttons are |
| Links | `TextLink` inside a sentence or as a row's name, taking its size and weight from what's around it; elsewhere, the same look is the `text-link` utility. `ActionLink` in a panel's header: small, muted, with a chevron, so it never competes with the heading. `BackLink` above a page's title |
| Icons | Gravity UI icons on every button with a verb, every menu item and every tab. An icon-only button is `IconButton`, whose label is its accessible name and its tooltip. A button that waits on the server is `PendingButton`, whose icon becomes the spinner. A row's spare actions are a `RowMenu`. A bin means delete: archiving has its own icon |
| Page glow | The artwork blurred by 64px, behind the top 480px of the page and fading into the background |
| Signature motif | The ticket stub, on issued tickets only |
| Payment form | Stripe's Payment Element on its `night` appearance, matched to these tokens |
| Dark mode | Public pages start dark, and a control in the header offers System, Light and Dark |
| Dashboard | The Netflix preset with Inter. It follows the system's light or dark setting until the account menu's System, Light and Dark control says otherwise. Pages use the full width, with no centred column |
| Sign-in and sign-up | One centred column on the hero field: the logo above a plain form, with the page's own colour pooled under it so the words always have clean ground. The same shape at every width. Mela red, never an organiser's colour, because there is no organiser yet (doc 14, decision 318) |

**Avoid:** purple gradients, glassmorphism everywhere, generic hero illustrations, stock dashboard card grids, and icons in coloured circles.

**Worth using on event pages:** a bar pinned to the bottom on phones with the all-in price and the buy button (DICE), and add to calendar with one clear host line (Humanitix). That bar is `StickyActionBar`: it measures itself into `--sticky-bar-height`, and the site footer leaves that much room below itself, so the bar never covers the end of the page (decision 313).

## The mark

**The canopy** (doc 14, decision 348): two bays of a market stall, on two poles, with a scalloped
valance. A mela is a market and a market is a row of stalls, so the mark is a picture of the
product rather than of a festival. It lives in `packages/ui/src/logo.tsx` and is drawn in
`currentColor`, which is what makes it correct in both themes, in monochrome, and on top of an
organiser's own brand colour without anything having to know which.

Geometry, in a 64-unit box: ridge 16, valley 29, eave 36, valance 36–43, poles 43–59.

| Rule | Why it is not decoration |
|---|---|
| **The valance overhangs the roof by 4 units each side** (roof `x 6–58`, valance `x 2–62`) | Drawn flush, the shape reads as two mountains. Five proportion studies showed this is the fix, not the pitch: an awning overhangs its frame and a mountain does not. Remove the overhang and the mark becomes generic |
| **The valance's 8 bites are the ticket notch** | `STUB_SDF` in `packages/ui/src/stub-sdf.ts` takes a semicircle out of each stub edge at half that edge's depth. The valance takes eight out of a 7-deep band at `r=3.75`, also half. Same gesture, two scales |
| **Two masters, switched at 24px** (`SMALL_MASTER_BELOW`) | A bite is 3.75 units deep in a 64-unit box, which at 16px is **0.94px** — under one device pixel, so it renders as a grey smear. Below the threshold the bites go, the valance deepens 7→8 and the poles thicken 6.5→8 |
| **Lockup: the ridge sits on the cap line, the pole feet on the baseline** | Measured, not eyeballed: the wordmark is set in Space Grotesk, whose cap height is 0.700em (its OS/2 table), and the mark spans ridge-to-feet across 43 of its 64 units, so the mark is sized `0.700/0.672` (1.042em) of the font size. Its feet sit 5/64 above its own bottom edge, and a replaced element's baseline is synthesised from its **border** box — a negative margin is ignored — so a `translateY` of 0.081em drops the feet onto the baseline. `LOCKUP` in `packages/ui/src/logo.tsx` holds the three numbers (mark, drop, the 0.38em gap); `Logo` spells them as classes and the share cards draw with them (decision 619) |
| **Devanagari is set 1.07× (0.687/0.642)** | Mukta 800's shirorekha is 0.642em. At 1.07× it lands on the same line as the Latin cap, so one rule covers both scripts instead of two. This matters for Nepal |

**The M is a resemblance, not a device.** The silhouette has an M's topology — stem, diagonal,
vertex, diagonal, stem — but its vertex sits 30% down where a letter M's sits at 60–70%, and it
cannot be moved: the deepest a valley can legally go is the eave line at 47%, because a roof
valley below its own eaves would pool water. Don't rebuild the mark to force the letter.

**Marigold** (doc 14, decision 349). `--brand-marigold` is `oklch(78% 0.167 72)` and
`--brand-marigold-ink` is its text, in `packages/ui/theme.css`.

| Colour | Ink on it | White on it | vs light page | vs dark page |
|---|---|---|---|---|
| House red `#e50914` | 3.93 | **4.67** | 3.95 | 3.28 |
| Marigold `#f8a300` | **8.60** | 2.01 | **1.89** | 9.86 |
| Marigold forced dark `#a96b00` | 4.28 | 4.29 | 4.30 | 3.00 |

**Marigold is never a fill on a light surface, and its text is never white.** Not a near miss:
1.89 against the light page is under the 3:1 WCAG 1.4.11 asks of a control's own edge, so on
white it does not read as a *shape*. There is no compromise shade either — at `#a96b00` white is
4.29 and ink is 4.28 and both fail. Marigold is what the brand looks like on dark surfaces: the
mark, the hero, the bay texture, the app icon. **Red is still what you press**, because it is the
only warm colour that carries white at 4.5:1.

**A bay tiles.** One bay is 32 units wide with the valley on both edges, so a row joins seamlessly
at any width. Two bays is the logo; N bays is the marketplace texture; one bay per category.

## Theming

HeroUI 3 is themed through CSS variables, so tokens live in `packages/ui/theme.css`. The Netflix values apply to every app through `:root` and `.dark`. To change theme, replace those two blocks with the theme builder's values, and keep the link in the comment above them current. Stage only adds the storefront's display type, which `apps/web` turns on with `class="dark" data-theme="stage"` on `<html>`.

`next-themes` applies the `dark` class on the dashboard and remembers the choice in the browser. The storefront does the same, starting dark.

The storefront is in English and Nepali (decision 440). Nepali lives under `/ne`, and the header's last link is the other language, named in itself: "नेपाली" or "English". Nepali text is set in Noto Sans Devanagari, behind Space Grotesk and Archivo, which have no Devanagari. On a Nepali page dates are Nepali, AD and BS alike, and money stays as receipts and wallets write it, "Rs 1,575.00". Copy in Nepali is plain, polite (`तपाईं`) and short, as the English is.

Our only changes to the preset are the text contrast fixes in the second block of `theme.css`, each measured, the field rules below them, and an edge on tick boxes and radios, with round radios (doc 14, decisions 149, 163, 164 and 176). Don't add others. Before adding a custom style, check whether a HeroUI variant already does the job. Fields take no `variant`, so they can't drift apart.

**Organiser branding:** each organiser picks one of **ten brand colours**, not a free hex (doc 14, decision 309). The ten are in `packages/contracts/src/branding.ts`, each chosen in OKLCH at a lightness where white text on it passes AA and the colour itself stands out from the light and the dark page by 3:1. `branding.spec.ts` measures all three for every colour, so no organiser can publish an unreadable page and no edit to the list can make one.

The colour is `--accent` inside a `data-brand` scope, so it reaches every HeroUI component at once: primary buttons, links, focus rings, chips and charts. In the dashboard that scope is `<html>`, decided from the path `proxy.ts` records, because HeroUI's popovers, drawers, dialogs and toasts portal to the body; in the storefront it is the page's own element, which is why doc 20 still lists its popovers. `packages/ui/theme.css` holds the ten blocks and re-derives the accent family the preset derives on `:root`; `brand-theme.spec.ts` checks the stylesheet against the list. It also fills the page glow when an event has no artwork, and the accent in that organiser's emails.

| Carries the organiser's colour | Stays Mela red |
|---|---|
| The dashboard shell, and everything in it | Sign-in, sign-up and password pages |
| An event's public page, its checkout and its help page | The platform console |
| The dashboard's live preview of an event page | Marketing and legal pages |
| Buyers' emails about that organiser's events | Account and security emails |

Red is the default, so an organiser who never chooses sees no change.

**Corners come from one token.** HeroUI derives `xs`, `xl`, `2xl`, `3xl` and `4xl` from `--radius` and leaves `sm`, `md` and `lg` at Tailwind's defaults, so `theme.css` fills those three in too. `rounded-lg` is the card's own radius, so a bordered box on a page matches the card it stands in for (decision 311).

## Email

Every email uses one frame from `packages/emails/src/components` (doc 14, decision 254), in the preset's colours written out as hex.

- **Header:** near-black, with the logo and wordmark, and a 3px red rule under it. An order code or label sits at the right in small monospace.
- **Buyers' event emails** (tickets, guest list, attendee, reminder) open with the organiser's artwork, then the event's name in Archivo at 125% width, uppercase, on near-black, with the date and venue under it. Then a heading in Space Grotesk, one red button, and the facts in a bordered list.
- **Account and team emails** are calm: a small red label, a heading in sentence case, short paragraphs, the facts, a panel with a coloured edge for anything to check, and at most one button. Red stays the action colour, so warnings are amber and security alerts dark red.
- **Tickets** are stubs: "Admit one", the name and holder, a dashed tear, the QR code on white in every theme, and the door code as text for blocked images.
- **Footer:** the wordmark, why this person got it and who to ask, links for buyers or for organisers, and a line saying it's a service email with no marketing.
- **Dark mode:** the page stays light by default. Apple Mail and others that read a style block get dark surfaces through classes, and the QR code stays on white. On a dark page the sheet would otherwise be the same near-black as the page behind it, so it sits a step above it and takes a hairline edge, which is what the grey page does for it in light mode.
- **The accent is the organiser's brand colour,** from the same list as the pages, written as hex because mail clients read no variables. Mela's own emails keep the house red.
- **Phones:** 600px wide at most, with less side padding and a smaller hero title below 480px.

Run `pnpm emails:preview` to render every email to `packages/emails/preview/`, and `--send` to see them in Mailpit.

## Motion

**Motion must explain something.** Every piece of movement in the three apps answers one question — what changed, where did it come from, or where did it go — and nothing moves to decorate. It lives in one file, `packages/ui/motion.css`, which `theme.css` imports, so all three apps move the same way (doc 14, decision 317).

**No animation library is installed, in any app.** CSS does the work: scroll-driven animations for reveals, `@starting-style` and transitions for states, and React's own `ViewTransition` for route changes when they land. The only JavaScript is `AnimatedNumber`, because the figures between two prices have to be made.

### The scale

Four durations and four easings. A screen that needs a fifth duration is a screen that needs rethinking.

| Token | Length | For |
|---|---|---|
| `--duration-instant` | 70ms | A press, and anything a finger is still touching. Any slower reads as lag |
| `--duration-fast` | 120ms | Hover, focus, a colour change |
| `--duration-base` | 180ms | The default. Most things that move, move for this long |
| `--duration-slow` | 260ms | Something arriving or leaving, where the distance needs the time |
| `--duration-deliberate` | 460ms | The ticket printing, a bar drawing to a quantity, and a live figure changing by itself. Nothing else |

| Easing | Curve | For |
|---|---|---|
| `ease-entrance` | Fast, then settling | Arriving, so the end position is what the eye reads |
| `ease-exit` | Slow to commit, then gone | Leaving. Nobody needs to watch it go |
| `ease-move` | Symmetric | Moving between two places it already had |
| `ease-overshoot` | Past, then back | A thing with weight letting go: a press, and the door's answer |

Durations are written `duration-(--duration-base)`, never `duration-200`. `motion.spec.ts` fails the build on a hand-written one, and on anything that moves without saying what happens when motion is reduced.

### The utilities

Each carries its own `prefers-reduced-motion` guard, so using one is always safe. There is deliberately no blanket `* { animation: none }`: React Aria waits for a dialog's exit animation before unmounting it, and cancelling every animation globally breaks that.

| Utility | What it says |
|---|---|
| `rise-in` | A page's main content arriving |
| `arrive` | A row or card arriving on load, in reading order. `arriveAfter(ms)` sets the stagger |
| `reveal` | A section arriving as it is scrolled to, on the browser's own scroll timeline |
| `grow-up`, `grow-right` | A bar drawing to its value |
| `punch-in` | A decisive answer landing at once: the door's green or red |
| `flash-accent` | A figure that just changed by itself, so a live update isn't missed |
| `press`, `lift` | What a control owes a finger, and what a card owes a pointer |
| `swap-slot`, `swap-label` | A fixed stack, so a control never resizes while it works |
| `work-rail` | Work is happening in this control and nobody knows for how long |
| `page-rail` | A page is on its way and nobody knows for how long. The same sweep, under the header |
| `lean` | A link saying where it goes, under a pointer |
| `print-ticket` | The purchase is done and the ticket prints |
| `drain-ring` | A hold draining away, timed by the browser from one duration |

`reveal` is the one that needs care: everything sits inside `@supports (animation-timeline: view())`, so a browser without scroll timelines never applies the hidden starting state and simply shows the page. That is also what reduced motion gets.

**The page rail is the one piece of motion that answers a wait nothing else sees.** A route that
has not been prefetched shows nothing between the click and the paint, and a filter, sort, page or
day range keeps the same route segment, so Next re-renders in place and no `loading.tsx` is ever
remounted — the screen simply sits there. The rail is 2px on the header's bottom border, absolute
so it shifts nothing, and it takes `--accent`, so an organiser's brand colour carries here too.

It is indeterminate for the reason the button's rail is (decision 341): a route can take 200ms or
four seconds and nothing in the browser knows which, so a bar that filled to a percentage would be
inventing one. **It is also mostly invisible, on purpose.** Nothing paints for the first
`--duration-base`, so the prefetched navigations that are most of them stay silent, and once it is
up it stays for `--duration-slow * 2`, so work that finishes just after the delay cannot flash. A
rail with neither threshold would blink on every click and mean nothing on the slow ones.

Reduced motion is where it parts company with `work-rail`, which hides itself because the button
it sits in has a label that changes. A page has no such label, so hiding the rail would leave the
people who asked for less movement with exactly the frozen screen they already had. They get a
still, full-width bar instead: it says "working" without moving.

**The press is two curves.** Down on `--duration-instant` with `ease-exit`, because the finger is
still on the control; up on `--duration-base` with `ease-overshoot`, which is the one job that
easing has. HeroUI's own button ships `transform 250ms var(--ease-smooth)` — plain `ease`, 3.5
times our rule, on a curve that starts slowly — so `press` has to be put on anything that matters.
It wins on layer order: a `@utility` lands in Tailwind's `utilities` layer and `.button` in
`components` (doc 14, decision 341).

**A control that works never changes size.** `swap-slot` and `swap-label` keep every state mounted
in one grid cell and show the live one with `data-show`, so a button is always as wide as its
widest wording. This is not a nicety: a 16px padlock carries HeroUI's `-mx-0.5` and a 16px spinner
does not, so swapping them grew the icon slot by 4px and slid the label at the exact moment a
buyer committed. The label changing is also what reduced motion is left with — the spinner stops
and the rail is gone, so the words are the only thing still saying anything is happening.

**A chart draws itself once.** The sales chart's area grows to its shape the first time a reader
sees it and never again: Recharts replays on every data change, and this one's data changes when
the measure is switched or a live order lands. A second draw would not be the same chart growing —
Revenue is in tens of thousands and Orders in hundreds, so the axis rescales — and redrawing on
every order would make the page restless. Its tooltip stays still on purpose, which is the
opposite decision for the opposite reason: it follows the pointer, and a tooltip easing after the
pointer reads as lag. `isAnimationActive="auto"` is Recharts' own reduced-motion check.

Moments worth investing in, all built:

- Ticket selection: quantity changes roll the total smoothly.
- Hold created: the clock icon is a ring that drains as the hold does.
- Purchase success: a burst of ticket stubs across the page, and the ticket prints and tears off, one after another.
- Scanner: instant full-screen green or red, overshooting, with distinct haptics and sound.
- Door app: what someone switches between (Scan, Search, Stats in the scanner; Scan tickets and Sell tickets on the home screen) is one bar of tabs at the bottom, 64 points tall for gloves. A choice made at a counter, such as how a buyer paid, is a row of radio cards with icons, not small radios (decision 459).

### The storefront's hero and column

Both front doors — `/` and `/organisers` — use one component, `HeroSection`: two columns, the
field, and a height of **85svh**, so a visitor crossing between them feels one site rather than
two. `svh` rather than `vh`, so a phone's address bar sliding away doesn't resize the hero under
the reader, and the padding inside it is small on purpose: anything bigger would drive the height
itself and the 85 would stop being true. The right-hand column is the product on `/organisers` and
the soonest event, as a poster, on `/`.

The storefront's column width is **one token**, `--container-site`, used by the header, the footer,
both heroes, the marketing pages, the event page, checkout and the sticky bar. Everything on a page
lines up, and there is one place to change how wide the site is.

### The hero field

The storefront's two heroes — `/` and `/organisers` — and the dashboard's sign-in, sign-up and password pages all stand on a field of ticket stubs in three dimensions, filling with the brand colour as an event sells out and settling back for the next on-sale. It is the product's own claim rendered: shared capacity, filling live. Doc 14, decisions 316 and 318 have the reasoning and the rules it keeps; `packages/ui/src/hero-field.tsx` has the code.

It is a background, never the message: masked to the foot of whatever it sits behind, quieter on a light page than a dark one, and leaning towards the pointer. It is the canvas and nothing else, so each page brings its own ground — the storefront hero's red glow, or the pool of page colour under a centred auth form. Where it cannot or should not run — no WebGL, data saver, a weak device, or a visitor who never scrolls to it — every one of those pages is already complete without it.

It is reached at `@mela/ui/hero-field`, not through the package's barrel, so three.js enters only the builds that ask for it. On the barrel it was emitted into the door app too: 130 KB an offline scanner at a gate can never use.

### The storefront's buttons

They are ordinary buttons. For a while every primary and tertiary call to action had two notches
bitten out of its sides, and the two most-pressed buttons — Pay, and Start selling — held a field
of small stubs on a canvas that answered the pointer and turned as a tornado while the bank was
asked. The owner did not want either, and both are gone (doc 14, decision 355). The shape language
stays where it is earned: the hero field's crowd, the confirmation's burst, `print-ticket`, and
the eight bites in the logo's valance.

What survives from that work is the part that was a fix rather than a flourish, in
`packages/ui/motion.css`: `press` gives every committing control the 70ms this doc asks for
instead of HeroUI's 250ms, `swap-slot` and `swap-label` are fixed stacks so a control cannot
resize under a finger while it works, and `work-rail` is an indeterminate rail, whose page-level twin `page-rail` came later (decision 411).

**An icon that means "onward" goes after the words; an icon that names a thing goes before
them.** Continue, Continue to payment, Get tickets and Email me a code carry a trailing arrow,
because the arrow is where the button goes. A padlock, an envelope or a bin leads, because it
says what the thing is. Going back takes a leading left arrow — "Change tickets", "Use a
different address". Doc 14, decision 356.

**An icon rides inside its wording, not beside the stack, wherever the wordings differ much in
length.** `swap-label` is as wide as its widest wording, so an icon parked outside it sits a fixed
distance from the box and a variable distance from the words: on the checkout's Get tickets
against "Getting your tickets…" that was about 50px of nothing between the arrow and the text.


### The confirmation burst

The one celebration in the product. When a checkout completes, two cannons throw a burst of ticket
stubs across the page behind "You're going!", they tumble, and they settle into a drift along the
bottom. It is confetti made of the thing that was just bought: the same notched stub the hero
field's crowd is drawn with and the printed ticket carries, in the organiser's own colour, never a
rainbow. Doc 14, decision 321 has the reasoning; `packages/ui/src/ticket-fall.tsx` has the code.

Three rules hold it to the same standard as the rest of the motion system:

- **It ends.** The flight is ballistic and closed-form, so the moment the last stub lands is
  arithmetic rather than a guess; the loop stops there and leaves a still drift, in a little over
  three seconds. This is a page a buyer leaves open — their order code is on it — and a
  celebration that loops is a battery spent for as long as they sit there.
- **Less movement means none at all.** This is the one scene deliberately *not* reduced to a
  still, which is what the hero field gives. The field's still frame still says something; a
  frozen confetti burst says nothing. So reduced motion gets no canvas, no chunk and no download,
  and the page it gets — the tick, the words, the order code, the summary — was never waiting on
  any of it.
- **It waits for the buyer.** A card payment can send someone out to their bank's app and back,
  and the page may well finish confirming while the tab is in the background. The burst's clock
  only advances while the tab is visible, so the celebration does not happen to an empty room.

The order code seeds it, so a buyer's burst is their own and the same every time that order is
opened. The size of the burst grows with the order, from a crowd for one ticket to a cap, because
counting the stubs out would make two tickets a disappointment and fifty a blizzard.

It is reached at `@mela/ui/ticket-fall`, on the same terms as the hero field, and shares
its three.js chunk: the second scene in the storefront costs **2.8 KB** on top of the first.

## Buyer experience

### Event page

- Mobile: full-bleed image, title, date, place, all-in "from" price, sticky "Get tickets" bar.
- An event in Nepal gives its date in Bikram Sambat after the AD one, as "Sat, 20 Mar 2027, 18:00 · 6 Chaitra 2083 BS", wherever a buyer sees it. Months are spelled as Nepali calendars spell them (decision 439).
- Desktop: one column, with tickets edge to edge and a bar pinned to the bottom for the basket.
- Sections: tickets, about, lineup or timetable, location, FAQs, organiser, refund policy. Built so far: tickets, about, organiser, age and refund policy, in `EventPage` from `packages/ui`.
- Its columns follow its own width, not the window's, so the dashboard's preview matches.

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
Orders
Audience
Finance
[Event picker]
  └ Overview · Tickets · Options · Capacity · Orders · Promotions · Preview · Settings
    (and later Attendees · Seating · Door · Reports)
Team
Audit log
Settings
```

### Key patterns

| Pattern | Use |
|---|---|
| Command palette | `⌘K` to search events, pages and actions, grouped, with the current event's pages first and keyboard hints in the footer. Orders and attendees join it as they arrive. It also reaches the settings tabs and does everything the account menu and organisation picker do: switch organisation, language and theme, open the door app, sign out. **A new page or account action is added here in the same change** |
| Setup checklist | Guides a new organiser through publishing, at the top of a draft's overview. It shows the API's readiness checks, so it can't disagree with what publishing accepts, and each open step links to where it's done |
| Live page preview | Side-by-side editing of the event page, as the Preview tab. Prices are all-in and follow an unsaved fee choice. Phones switch between Edit and Preview. It's always dark, like the storefront, but uses the dashboard's type until the storefront's event page exists |
| Ticket board | A full-height page of Kanban columns by category. Only columns scroll, inside a fixed title and an "Add ticket" footer, and each column is a flat list with a line between tickets. Cards move by mouse, touch, arrow keys or a menu. Grips and menus sit at the end of the row and appear on hover where a device can hover, keeping their space while hidden so nothing shifts or looks indented. The category's count sits beside its name. Fee notes live in a tooltip beside the page title, which a tap also opens. Filtering turns dragging off, because positions in a filtered list mean nothing |
| Option list | An event's options are one bordered list, each row showing how it's answered, its choices with price and stock left, and which tickets ask it. An empty list offers the presets. Tickets pick options from a searchable multi-select in the ticket drawer |
| Multi-select | `FormMultiSelectField`, on HeroUI's Autocomplete: one field that opens a searchable list, with the choices as text in the trigger. Use it wherever a form would otherwise list a column of checkboxes |
| Ticket details | Choosing a ticket on the board opens a drawer with what it has done: sold, orders, revenue, what's left, 30 days of sales and the latest orders, then how it's set up. Its button goes on to the editor. Door staff see the set-up, with no sales. Stock in this drawer is left to sell only, because a shared pool's sold count isn't this ticket's |
| Settings | Organisation and event settings are tabbed pages with the open tab in the address, so a link can open one. `UrlTabs` for separate panels, and `EventForm`'s `tabs` layout for one form across tabs, which opens the first tab with a problem when a save fails |
| Overlays | **Every overlay is a HeroUI Sheet**, from `@mela/ui`, in one of three shapes (decision 410). `SheetPanel` is work beside the page — an order, a ticket type, the filters, the navigation: **from the right at 600 and above, up from the bottom below it**, in `sm`/`md`/`lg` widths. `ConfirmSheet` is a blocking question, with a status mark and two buttons and `role="alertdialog"`. `FormSheet` is a short form that doesn't deserve a page. Both of those stay **in front of you at every width**: a bottom sheet on a phone, and a centred 28rem card floating off the bottom edge on a pointer, because a question is not beside the work, it *is* the work until it is answered. A panel is for quick work without losing your place, not for reading something that has its own page: editing an event has its own page, and only creating one uses a panel |
| How a sheet knows its edge | `useIsCompactWindow()` — one `matchMedia('(width < 600px)')` on `useSyncExternalStore`, at the Compact threshold above, not Tailwind's `sm`. **This is the one place a window media query is right**, because an overlay is pinned to the window rather than sitting in a cell of it. It is read in JavaScript because `placement` is a prop: React Aria drives a sheet's gestures and exit from a scroll container, and `sheet.css` says in as many words not to move the panel with CSS |
| Sheet traps | Two, both commented in `sheet.tsx`. **`isDetached` and a width cap are needed together** — detached alone is full width, and a margin alone never lands, because React Aria cancels its overscroll padding with an *inline* `margin-bottom`. And **a sheet taller than its window never scrolls its body**, because `[data-expanded]` only arrives when an `IntersectionObserver` sees the whole panel |
| Card and table views | Lists that benefit from artwork offer both, with the choice remembered in a cookie. Choosing an event opens its overview. Its "⋯" menu goes to its settings |
| Page height | A page whose main thing should fill the window wraps it in `PageFill`, which marks itself `data-page-fill` so the event layout knows to be exactly as tall as the window. `ListPage` is `PageFill`. An empty section uses `EmptyState` with `isFill`, so it is as tall as the list it replaces instead of a small box above a field of background |
| Lists | Every table is one `DataGrid`, inside a `ListScope`, with `ListToolbar` above it, on a `ListPage`. The table fills the height left over, its rows scroll under a fixed header, and paging sits on the table's own surface, always in view. Search, filters, sort and page live in the address, so a view can be shared and the back button works, and the server does the work. A change keeps the old rows on screen, dimmed, until the new ones arrive. A filter that returns nothing says what to try, and only a list with no data at all offers the main action |
| Saved table views | Filters and columns persist per user |
| Inline edit | Capacity and price updates in the table |
| Undo toast | For safe reversible actions |
| Confirm by typing | Only for destructive bulk actions, such as cancelling an event |

HeroUI's Command, DataGrid and Filters components are paid Pro items, so we build our own on the free parts, following Pro's shapes. `DataGrid` takes columns, rows and a page. The command palette uses HeroUI's Modal, SearchField and ListBox with React Aria's `Autocomplete`.

An order opens in a drawer over its list, at `?order=`, with no page of its own. A question that comes with a ticket sits under that ticket, once per item, and extras appear under the tickets once one that offers them is chosen.

A drawer's whole-form errors sit in its footer above the save button, because a long form can scroll its top out of view. Its Cancel closes through `SheetClose`, so it animates out like every other way out. When a drawer, panel or step replaces its own view, `useFocusOnChange` takes focus to the new heading. In a long editor, a failed save also says there to check the fields marked in red, because a field's own message can land just out of view.

Event times are entered as wall-clock time in the event's timezone and stored in UTC. Use HeroUI's Autocomplete for long pick-lists, not ComboBox, whose popover closed unpredictably inside the event form.

HeroUI v3 has no Navbar or Sidebar. The shell is a 240px sidebar that collapses to a 56px icon rail with tooltips, using Cmd or Ctrl B or the navbar toggle, and remembers its state in a cookie. Between the workspace and organisation links sits an event picker, with that event's pages under it. It shows the event in the address, or the last one you had open, or the next coming up, so those pages stay in reach from anywhere. Choosing another event keeps you on the same kind of page. Phones use a right Drawer with the same navigation. The navbar holds the sidebar toggle, breadcrumbs, search, notifications and the account menu, and only the main column scrolls. The account menu's card is two rows, with the name and role above the email, and the theme control sits below it as a segmented control. Organisations and events share one `SidebarPicker`: a field showing what you're in, which opens a searchable list, and on the rail only the thumbnail. The navbar's search is a button drawn as HeroUI's search field, so it reads as a place to type; it is a 40px icon below `lg` and opens out to 256px at `lg`, because the breadcrumbs arrive at `md` and a field that wide left them nothing on a tablet. The breadcrumbs themselves truncate rather than run out of their box, and the crumb that gives way is whichever sits between the section and the page you are on.

HeroUI's Segment is a Pro component, so `Segmented` in `packages/ui` is our own, on `ToggleButtonGroup`. React Aria's `SelectionIndicator` slides the selected pill between segments, as Pro's does, and nothing else behind a segment paints. Use it for every choice of two to four short things. `sm` is for inside a card, and `md` sits level with a field in a toolbar.

A switch, tick box or radio puts its control and `Label` inside `Content`, with any `Description` beside `Content`. Anything else stacks the label under the control. A date that can be empty clears from an icon inside its field.

### Event overview

It answers the same three questions for one event, in the order an organiser asks them, following the primary and secondary columns of Shopify's and Stripe's detail pages and the sections of ticketing overviews such as Hi.Events and Eventcube:

0. On a draft, the setup checklist. On a cancelled or archived event, a notice saying so.
1. Four KPIs in one divided card: Revenue, Sold, Left to sell, and the countdown. Two by two on a phone. A role that can't see sales gets three.
2. Needs your attention, only when something does, using the bell's items for this event.
3. Sales over time with a range control, beside Coming up.
4. Capacity, Top sellers and Ticket line-up, side by side on a wide screen.
5. A table of tickets grouped by category, beside the event's details. Images are in the event's Settings.

**Only show totals that are true.** A ticket's `stock` is its tightest pool, so tickets on a shared pool report the same numbers, and pools can overlap. Never add `stock.sold` up across tickets, and never multiply it by a price. Stock totals come from one pool, and each ticket shows only what's left of it. Sold per ticket, revenue and sales over time come from orders, never from stock, and a refunded or cancelled order counts in none of them. Empty categories are left out. **Never add two currencies** (decision 431): a headline or chart shows one, with a currency switch beside the range only when there are several, and a row across events shows each currency's amount side by side, "£82.60 · A$99.00".

Charts use `--accent` for sold, `--muted` for on hold and `--default` for what's left. `--warning` beside `--accent` fails a colour-blind check in light mode, with a ΔE of 2.1. Every chart states its numbers in text. A stacked bar per pool beats a donut, because a pool is a ratio against a limit.

Recharts draws only what needs a pointer: sales over time, with one axis, a 2px line, a hairline grid and a tooltip that leads with the value. Anything that can be read at rest, such as capacity, top sellers and sparklines, is plain HTML or SVG drawn on the server, so it's there on first paint with nothing to hydrate.

### Promotions

A table on the event's Promotions tab, with each code's discount, tickets, uses and live status, edited in a side drawer. Delete is disabled once a code is used, and the drawer says why its name and discount are locked. Door staff can't see codes, because a code is worth money to anyone who reads it.

### Audit log

A table of plain sentences, newest first, such as "Changed Finn Finance's role from Finance to Admin", with who and when. Owners and admins only, with filters as links, so a filtered view can be shared. Times are formatted on the server, because browsers name timezones differently.

### Dashboard home

It answers in five seconds: How are sales? Do I need to do anything? When is my next event? It leads with a sentence, such as "142 tickets sold this week, up 18%", then three KPIs with sparklines, a chart, what's coming up, what needs attention and the latest orders. System status moved to Settings.

## Layout across devices

The rule, in one line: **the page skeleton is set by the window, and everything that fills a cell
of it is set by its own width.** Media queries for the skeleton, container queries for the parts.

### Why the window is the wrong ruler for a part

A dashboard component is not on the window, it is in a slot the shell hands it. The shell's main
area is the window less the sidebar (`w-60`, 240px, appearing only from `lg`) and its padding
(`p-4`, then `lg:p-6`), so a table's actual width is:

| Window | Sidebar | The table gets |
|---|---|---|
| 390 | none | 358px |
| 768 | none | **736px** |
| 1024 | 240px | **736px** |
| 1024 | collapsed | 920px |
| 1440 | 240px | 1152px |
| 1440 | collapsed | 1336px |

Two rows of that table carry the whole lesson. **768 and 1024 give the component exactly the same
736px**, because the sidebar arrives at the width that was supposed to pay for more columns — so
every `lg:` rule revealed a column into a space that had not grown by one pixel, and a laptop was
the worst place to read a table. And **collapsing the sidebar hands back 184px that nothing could
spend**, because no window breakpoint notices a sidebar.

### The size classes

The thresholds are Material 3's window size classes, used because Material defines them against
*the window an app has been given* rather than the device it is on — the same correction. Applied
to a component's own width:

| Class | Width | What a list does | What a form does |
|---|---|---|---|
| Compact | < 600 | Cards, one per row | One column |
| Medium | 600–839 | Table: the row header and the `roomy` tier | One column |
| Expanded | 840–1199 | adds the `wide` tier | Two columns where fields pair |
| Large | ≥ 1200 | adds the `widest` tier | Two columns |

`DataGrid` names its container `@container/grid`, and a column says how much room it is worth with
`from: 'roomy' | 'wide' | 'widest'`. The names are deliberately not `sm`/`md`/`lg`: those read as
window breakpoints, and reading them that way is what caused the cramping.

### Compact is not a smaller table, it is a different shape

Below 600px a row becomes a card, because three columns in 358px is a table's remains rather than
a table — and keeping those columns alive is what forced `break-all` to shred addresses down the
page. A card says what the row is, puts the figure that matters opposite it, and labels the rest
underneath.

**A card carries more than the narrow table did, not less.** It has vertical room where a column
has none, so it shows every field including the ones only a `large` table reaches. Information
parity is the standard: a phone is a different shape, never a worse account of the same data.

### Rules

- **Never put a window breakpoint on a component that sits in the shell.** `sm:`/`lg:` belong to
  the skeleton: the sidebar, the drawer-versus-page decision, the page gutters.
- **Give a component a named container** and query that, so a component nested in a cell can own a
  container without stealing its parent's.
- **Restyle one markup; never render the shape twice.** The card and the row are the same cells
  told to sit differently, not a table and a list with one hidden. Rendering both puts every value
  in the document twice, and `display: none` does not undo that — anything reading the page finds
  two of each. The test suite said so in the plainest words available, "strict mode violation:
  resolved to 2 elements", and a test runner tripping over it is the cheap version of a screen
  reader or a scraper doing the same.
- **Label a card's lines with `content: attr(data-label)`,** not a `<span>` per cell, for the same
  reason: a pseudo-element paints the column's name without adding it to the document once a row.
- **Decide the shape in CSS, not JavaScript.** A `ResizeObserver` measures after paint, so every
  load shows a frame of the wrong layout; a container query has the answer before the first paint.
- **A container must not resize itself from its own query**, or it oscillates. Query the wrapper,
  size the children.
- **Test by the component's width, not the window's.** The same table at window 1024 is a
  different size class with the sidebar open and closed, and both need looking at.

## Marketing pages

The organiser-facing pages live in `apps/web`, beside the storefront, so they share its domain, header and Stage type (decision 232). Nepal and Nepalis abroad come first, the UK alongside (decision 580):

| Page | What it sells |
|---|---|
| `/organisers` | The overview: every way to pay, SMS tickets and Nepali, the box office, the door, the hard parts, who it's for, getting found, proof, what's next |
| `/organisers/payments` | Payment methods by place, rupee payouts, refunds, tax invoices, currencies |
| `/organisers/box-office` | Selling at the gate, a counter and through agents; printed tickets |
| `/organisers/check-in` | The door app |
| `/pricing` | The fee in each market, one tab each, with the calculator |

Buyers keep `/`, which links organisers on.

- **Show the product, not illustrations.** Figures are drawn from the product's own parts in `components/marketing/*-visuals.tsx`: the Khalti checkout on a phone, the SMS with its share buttons, the box office's sale screen and its 80 mm printed ticket, the Orders list, capacity bars, a fee breakdown, the payout statement, a tax invoice, a tour priced in seven currencies, and the door app's green screen. The Nepal figures show the seeded Dhun Nights: Kathmandu, so the demo data matches (decision 583). They sit on borders and surface colour, with no shadow, as Elevation above says. No screenshots, stock photos, generated art or wallet logos.
- **Every number comes from the code.** Prices call `quoteTicket` on the right currency's schedule, dates call `formatEventStart`, and the pricing page and its calculator read every currency's fee from the API as staff set it (decision 582).
- **Only claim what's built and tested.** What isn't yet sits under On the way with Coming soon: payment plans, reserved seating, Fonepay and NepalPay QR with ConnectIPS, and tickets sent by WhatsApp and Viber. No customer logos, testimonials or competitor comparisons until real ones exist and the owner approves them.
- **Rhythm of the overview:** a hero with one primary action, the pay-with and sell-in strip, four facts, three steps, four numbered feature rows that alternate sides, a grid of the hard parts, who it's for, getting found, tested-not-promised, everything included, On the way, questions and a closing call. The other pages open with `PageHero` and are built from the same sections (`StepList`, `DetailList`, `CardGrid`, `SplitSection`), so they can't drift apart.
- **The header (decisions 581 and 586).** From `md`: Events, For organisers (a disclosure of the five pages with a line each), Pricing, My tickets, the language and the theme; from `lg`, Sign in and Start selling on the organiser pages only. Below `md`: the logo, My tickets and a menu button opening a bottom sheet with everything, including the language and the theme. Both menus are the browser's own popovers, not HeroUI's overlays, because the header is on every page and React Aria's overlays cost 44 KB there.
- **A person to ask.** Every closing call ends with Talk to us, WhatsApp first where a number is set, and the footer has the same plus Follow us; each link appears only once its variable is set (decision 584).
- **Grids state their column.** Every grid says `grid-cols-1` at the base width, so a figure shrinks on a phone rather than widening the page (decision 585).
- **Fast by default.** Pages are static, with no client JavaScript except the market tabs and calculator, the menus, the theme control and the hero field, which is a chunk of its own that loads only once the hero is on screen. Questions use `<details>`, and each FAQ is also published as `FAQPage` structured data.
- **Share cards (decision 587).** Each page has its own `opengraph-image` and `twitter-image`, in
  each language: the eyebrow, the headline as large as three lines allow, and the first sentence
  of the lead, all read from the page's messages, on the dark ground with the red glow, a red band
  along the foot and the wordmark. No figure: the words are the picture. HarfBuzz sets the words
  in the page's own fonts (`src/app/fonts`), so the Nepali is shaped as the page's is; Nepali is
  set at 1.2 and not letter-spaced, as the pages set it (Nepali, under Visual direction).
- **Headings:** `h1` and `h2` take Stage's display type; the overview's hero is `7xl` and the other pages' `6xl`. Small headings that are `h2` for structure, such as a footer column or the phone menu's groups, put the body type back with `plain-heading`.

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

### A list's own furniture

- **A section's action sits beside its title, and the description runs under both** -- one
  `SectionHeader`, used by `Panel` and by any page with the same shape. A title and an action are
  short and always fit a row together; the prose is what wants the full width, and a wrapping row
  drops the action below it at the start of a line (decision 399).
- **A toolbar is one row at every width, and it buys that row in a fixed order.** The search
  flexes between 8rem and 18rem and gives first; then an action's word goes, because its icon and
  accessible name still say what it does; a filter's *value* goes last, and only as far as the
  sheet, because it is the one thing in the row that says what the list is showing. Filters come
  inline at the toolbar's medium width while there are two and wait for expanded at three or
  more; words on buttons wait for large (decision 403).
- **On a phone a row is a ledger line.** Name on the left, the figure and its status on the
  right, the rest muted underneath and joined by `·`. A column says where it lands with `card`:
  `title`, `amount`, `meta`, `state`, `actions`, `off`. No labels: the heading row goes `sr-only`
  so a screen reader still has them, and position and type do the rest (decision 404).
- **A drawer keeps its labels and leads with its figure.** One record read in detail is where a
  label belongs, so a drawer is not a ledger. What it does borrow is weight: the amount and its
  status open it, and a breakdown groups into sums with a rule on each total and subtractions
  written as subtractions (decision 405).
- **A list with nothing in it renders no table.** The frame, the footer and the pager stay, so the
  page does not change shape between one row and none, and the message is centred in the room that
  is left -- which a table cannot be, at any width, once the card layout has made it a block
  (decision 398).
- **A list's parameters live in the address**, whether the API cuts the list or the page does. The
  capacity list is cut in the page, because the same read serves two other pages that need every
  pool; nothing about the page gives that away (decision 400).

## Accessibility

- WCAG 2.2 AA on buyer journeys. HeroUI's React Aria foundation helps, but doesn't finish the job.
- Full keyboard flows, and visible focus states.
- **44px is the size of a control; 24px is the size of a word in a list.** A button, a nav item,
  a menu row, a tab or a drawer's close button is a control and takes 44px (WCAG 2.5.5, AAA);
  where one cannot grow without overlapping its neighbour, WCAG 2.5.8's 24px is the floor and doc
  20 lists what is still short. A **list of text links**, such as the footer's columns, takes
  2.5.8's 24px instead and keeps its own 8px gap: a 44px box around 18px of text pads it with 13px
  of nothing, so the space between two links grows larger than the space between a heading and its
  own list, and the grouping inverts (decision 397). Prefer a size every pointer gets over a
  `pointer-coarse:` one, which cannot be seen by resizing the window it is built in.
- **A sheet carries its own close button.** On a phone a sheet is the full width of the screen, so
  there is little page behind it to press and a phone has no Escape key. `SheetShell` renders
  HeroUI's `SheetCloseTrigger` once for every panel and form, so a new one never has to remember
  (decisions 402, 410). A `ConfirmSheet` is the exception and has none: its two buttons include
  the way out, and a third control that also means "no" is one more place to miss.
- **A phone sheet has a drag handle**, and it is the affordance, not the mechanism: touch
  dismissal is React Aria's native scroll snapping and works without it. A sheet against the right
  edge of a desktop is not dragged, so it doesn't pretend to be.
- **Under the handle, the title and the cross share one line**, close to the grip, and the last
  thing in any sheet ends 24px up, or above a phone's home indicator. `theme.css` holds both,
  measured in its comment.
- Status never shown by colour alone, and never on two lines: `.chip` is `nowrap` here, because
  HeroUI lets a pill wrap and a wrapped pill is a blob (decision 391).
- **Alignment is set by the container, not the component.** HeroUI's `Paragraph`, `Heading` and
  `Label` default to `align="start"` and write it on the element, which beats a parent's
  `text-center`; `theme.css` makes that default inherit, so `text-center` on a wrapper works the way
  it reads. Pass `align` only when a component really must differ from the block it is in.
- Automated checks with axe in Playwright, plus manual VoiceOver passes on checkout.

## Design process

1. **Phase 0, done:** a moodboard of real ticketing sites, then the owner picked Stage, applied as a small set of tokens on top of HeroUI's defaults.
2. Add new tokens only when a screen needs them.
3. Build screens directly in code. **Storybook does not exist** (doc 11). Components are covered by
   Vitest browser-mode tests in a real Chromium instead — `apps/web/src/components/checkout` has
   the first three — plus the specs in `packages/ui` that hold the motion and theme rules.
4. Run each major flow through `/web-design-guidelines` and a real phone before marking it verified.
5. Test checkout with five real people before M2.
