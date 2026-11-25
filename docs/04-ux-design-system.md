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
| Status | **Accent is the organiser's colour and means "press this", never a state.** Statuses take four tones, live, attention, problem and neutral, through `StatusChip` (decision 740) |
| Display type | Archivo at full width, semibold, uppercase, on `h1` and `h2`: one weight on every page, as HeroUI's `Heading` sets it (decision 1064). It's the closest free match to Shotgun's paid Monument Extended. Every app that draws the Stage theme loads the font's width axis (decision 423). A section's or card's heading under it takes `plain-heading`, which sets it in the body face |
| Body type | Space Grotesk |
| Nepali | Noto Sans Devanagari, behind every face. Devanagari's headline bar joins a word's letters, so no Nepali text is letter-spaced except codes in the mono face, and `h1` to `h3` take a 1.25 line so the marks clear the next line. The rule is `:lang(ne)` in `packages/ui/theme.css`, for all three apps, so no call site asks for it (decisions 617, 741); Stage's display headings keep their own 1.2. The native apps set 1.25 from `text-3xl` up in every language, in `packages/native/type.css`, since iOS clips a mark that rises above the line (decision 989) |
| Numbers | Tabular figures in all prices and tables |
| Corners | `--radius` and `--field-radius` of `0.125rem`, which makes buttons and cards 6px and fields 2px, as the theme builder shows them |
| Elevation | Surface steps and thin borders, with shadows reserved for overlays |
| Imagery | Organiser artwork, a banner above the title at every width: edge to edge on a phone, and on a laptop the page's width at most 24rem tall (decision 880) |
| Field spacing | **Every field has one rhythm** (decision 902): its label, 4px, the control, 4px, then its description, which the error replaces. A group of radio cards is a field too, so its description goes under the cards, and an error starts on the label's edge, as the description does. A choice that can't be saved yet is shown disabled with why on it, in place of its line, never offered and then refused (decision 903) |
| Fields | The preset's own: no border, and a fill. On anything raised (cards, drawers, dialogs, tables) they take `--default`, the fill of HeroUI's secondary variant, through tokens, so no field sets a variant. They're 36px beside a 36px button, and 40px below `md`, where buttons are |
| Links | `TextLink` inside a sentence or as a row's name, taking its size and weight from what's around it; elsewhere, the same look is the `text-link` utility. `ActionLink` in a panel's header: small, muted, with a chevron, so it never competes with the heading. Breadcrumbs carry the way back; there is no back link |
| Icons | Gravity UI icons on every button with a verb, every menu item and every tab. An icon-only button is `IconButton`, whose label is its accessible name and its tooltip. A button that waits on the server is `PendingButton`, whose icon becomes the spinner. A row's spare actions are a `RowMenu`. A bin means delete: archiving has its own icon |
| Page glow | The artwork blurred by 64px, behind the top 480px of the page and fading into the background |
| Signature motif | The ticket stub, on issued tickets only |
| Payment form | Stripe's Payment Element on its `night` appearance, matched to these tokens |
| Dark mode | Public pages start dark, and a control in the header offers System, Light and Dark |
| Dashboard | The Netflix preset with Inter. It follows the system's light or dark setting until the account menu's System, Light and Dark control says otherwise. Pages use the full width, with no centred column |
| Mela Business | The dashboard's Inter, embedded in the app in four faces (Regular, Medium, SemiBold, Bold), at HeroUI Native's defaults. Its theme is the phone's, System, Light or Dark, from Settings (decisions 990 and 994). Native tabs in house red; the icon is the web's marigold with the ink mark, and the splash the mark on the app's background, ink on light and marigold on dark (decision 995). Its shapes, spacing, type and parts are the phone's own: "Mela Business on a phone" below (decision 1015), which overrides this section's corners, avoid list and icon rules there |
| Sign-in and sign-up | One centred column on the hero field: the logo above a plain form, with the page's own colour pooled under it so the words always have clean ground. The same shape at every width. Mela red, never an organiser's colour, because there is no organiser yet (doc 14, decision 318). English and नेपाली beside the logo while signed out; sign-up starts with a code to a mobile, the password one click away (decision 1123) |

**Avoid:** purple gradients, glassmorphism, generic hero illustrations, stock dashboard card grids, icons in coloured circles, dashed boxes that nothing can be dropped into, and `rounded-xl` or larger in product UI.

**Worth using on event pages:** a bar pinned to the bottom on phones with the all-in price and the buy button (DICE), and add to calendar with one clear host line (Humanitix). That bar is `StickyActionBar`: it measures itself into `--sticky-bar-height`, and the site footer leaves that much room below itself, so the bar never covers the end of the page (decision 313).

## The mark

**The canopy** (doc 14, decision 348): two bays of a market stall, on two poles, with a scalloped
valance. A mela is a market and a market is a row of stalls, so the mark is a picture of the
product rather than of a festival. Its geometry lives once, in `CANOPY_PATHS`
(`packages/contracts/src/canopy-mark.ts`): the web's `CanopyMark`, the apps' `MelaMark`, and every
app icon, favicon, install icon and splash, which `scripts/brand-icons.mjs` writes, all draw it
(decision 1054). On the web it is drawn in `currentColor`, which is what makes it correct in both themes, in monochrome, and on top of an
organiser's own brand colour without anything having to know which.

Geometry, in a 64-unit box: ridge 16, valley 29, eave 36, valance 36–43, poles 43–59.

| Rule | Why it is not decoration |
|---|---|
| **The valance overhangs the roof by 4 units each side** (roof `x 6–58`, valance `x 2–62`) | Drawn flush, the shape reads as two mountains. Five proportion studies showed this is the fix, not the pitch: an awning overhangs its frame and a mountain does not. Remove the overhang and the mark becomes generic |
| **The valance's 8 bites are the ticket notch** | `STUB_SDF` in `packages/ui/src/stub-sdf.ts` takes a semicircle out of each stub edge at half that edge's depth. The valance takes eight out of a 7-deep band at `r=3.75`, also half. Same gesture, two scales |
| **One master at every size** (decision 1054, replacing the small master below 24px) | The scalloped valance is what people recognise, so a plain one in a tab or on a home screen read as a different mark. At 16px a bite is 0.94px deep and softens into the edge rather than vanishing; at 32px, a high-density tab's size, it reads. The owner chose the same mark everywhere over a crisper plain one at the smallest sizes |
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

Every email uses one frame from `packages/emails/src/components` (doc 14, decisions 254 and 1086), in the preset's colours written out as hex. It is **one light page and one 560px column**, with no card on a grey page and no dark band: Gmail on a phone inverts every colour in dark mode and reads none of our dark rules, so a near-black header came out light grey over a dark body. A white page with dark words inverts into one dark email instead.

- **Header:** the mark and "Mela" in ink on the page, with an order code or label at the right in small monospace.
- **Parts are told apart by space and hairlines, not boxes.** Facts sit on the column's own edge, a hairline above each, label beside value on a desktop and over it on a phone. A receipt is lines with amounts at the right edge, a hairline, then the total. Sections are 36px either side of a hairline.
- **Only three things are panels:** a ticket, a one-time code and a callout. A callout's tone is its tint (neutral grey, success green, warning amber, danger pink), never a coloured edge.
- **Buyers' event emails** (tickets, guest list, attendee, reminder) open with the organiser's artwork as a rounded image, then the event's name as the `h1` in Archivo at 125% width, uppercase, with the date and venue under it. Then a heading in Space Grotesk, one button, and the facts.
- **Account and team emails** are calm: a small red label, an `h1` in sentence case, short paragraphs, the facts, a callout for anything to check, and at most one button. Red stays the action colour, so warnings are amber and security alerts dark red.
- **Tickets** are passes: a strip in the brand colour with "Admit one" and the count in white (the brand colours pass AA only with white on them, not as words on grey), the name and holder, a dashed tear, the QR code on its own white tile in every theme, and the door code as text for blocked images.
- **Footer:** a hairline, the small mark, why this person got it and who to ask, links for buyers or for organisers with a middle dot between them, and a line saying it's a service email with no marketing.
- **Phones:** the column is the screen less a 24px gutter, with no gutter outside it. Below 480px the facts stack, the button goes full width and the headings step down a size. All of this works with no style block at all, which is what the Gmail app gets with a non-Google account; the phone's rules use only class selectors, so Gmail keeps them.
- **Dark mode:** clients that read `prefers-color-scheme`, such as Apple Mail, get the Stage's near-black page through classes, in a style block of its own, because Gmail drops that query. Clients that invert get one dark page by themselves.
- **The accent is the organiser's brand colour,** from the same list as the pages, written as hex because mail clients read no variables. Mela's own emails keep the house red.
- **Nepali labels have no letter-spacing**, which would break Devanagari's headline bar, and are a step larger.

Run `pnpm emails:preview` to render every email to `packages/emails/preview/`, and `--send` to see them in Mailpit. `emails.spec.tsx` holds the frame to its rules: one `h1`, `lang` on the body, only light surfaces and the brand colour painted inline, and an order with 20 tickets under 80% of the size Gmail clips at.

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

Inside the column everything starts on its edge (decision 882). A row that scrolls sideways on a
phone (chip links, the home shelf, an order's stubs) bleeds to the screen with `-mx-4 px-4` and
sets `scroll-px-4`, or its snap pulls the first item off the gutter. A side column is drawn only
when it has something in it, and a card grid beside one takes a column fewer. Cards that sit in
one set share one inset: the order page's receipt and help take the stubs' 1.25rem. An icon button
that ends a row puts its glyph, not its box, on the edge the figures under it end on.

**A line with an action beside it is one row that wraps, never a column at a breakpoint**
(decision 883). The words grow from a 12rem basis (`grow basis-48 min-w-0`), the action is
`shrink-0`, and the row is `flex-wrap` with `justify-between`, so the action drops under the words
only when the two genuinely don't fit, at whatever width that is. `flex-col sm:flex-row` decides
by the window instead, and stacks a pair that would have fitted. What is meant to stack keeps its
column: a form's fields on a phone, a label over the chips it names, an event's two dates, and the
order page's stubs, which become a swipe row.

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

**A quiet button keeps its shape, and its box sits on the edge** (decision 881). A low-emphasis
action in the storefront (Change tickets, Add a promo code, Change, Clear all, Send again) is
HeroUI's `tertiary`, so it reads as a control beside filled fields and buttons, and nothing
pulls it out with a negative margin: its box lines up with the column's edge as the fields, the
step circles and the headings do. `ghost` is left to an icon button inside a row or a field, such
as removing a promo code or copying the order code, and to a suggestion inside a field's hint.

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
- Desktop: from 840px of its own width, the hero (cover, date, title, summary, and the byline, Add to calendar and Share) runs across the whole page, and only under it two columns: the details on the left and the ticket picker with its all-in total in a panel on the right that stays in view while they scroll (decisions 791, 880). The cover is 5:2 there, held under 24rem and under 45% of the window so the tickets still start near a laptop's fold; with no artwork the poster is a 4:1 band, and the heading under it says the name. Below 840px, one column in the order a buyer who came to buy needs it: hero, tickets, then the details, with the bar pinned to the bottom.
- Sections: tickets, about, lineup or timetable, location, FAQs, organiser, refund policy. Built so far: tickets, about, organiser, age and refund policy, in `EventPage` from `packages/ui`.
- Its columns follow its own width, not the window's, so the dashboard's preview matches.

### Checkout

One page, in three short steps: **Tickets → Details → Pay.**

- Total always visible, in a sticky summary.
- **The form's column has one left edge** (decision 881): Change tickets, the steps and the heading are one group, 16px apart, 24px under the summary bar on a phone and 24px over the form; every box in the column starts where the fields do.
- Express pay first: Apple Pay and Google Pay.
- Guest by default, with no forced account.
- Details are saved in the session, and survive a refresh.
- Email typo detection.
- Inline validation on blur, and errors explain how to fix them.
- A timer appears only once a hold exists, with a warning before expiry.
- **The details step asks for names, email and an optional phone, and nothing else by default.** Email and phone take the full row; the phone's country is the field's first part, the browser's own select over the dial code (decision 860). Naming someone else and a billing address wait behind one **More options** disclosure, each a box that opens its fields (decision 861).
- **A payment that couldn't start** reads "We couldn't start the payment. You haven't been charged." above the button, with Try again where pressing again can work; a second failure in a row adds "Your tickets are held until 19:42." (decision 862).
- **Express Checkout comes first**, then "or pay by card" once Stripe draws a wallet button, then the Payment Element (decision 863). Nepal's wallets are radio cards with one Pay button that names the one chosen (decision 864).
- **A hold that ends is a sheet over the page**: "Your hold ended", "They may still be available.", with Hold them again and Back to event (decision 865).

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

The order page reads top to bottom as the gate needs it (decision 867): the tickets, swiped side by side on a phone when there are several; one row of Add to calendar, Directions, Share and Download PDF; **Your order** as a receipt, with the code to copy, what was bought, the total, how it was paid and who sold it; then **Need help?** with the refund policy and Report a problem.

### Codes, your data and reports

- **A code a buyer is sent is six slots** (`CodeEntry`, HeroUI's `InputOTP`) that send it once the last is filled, with Resend code after thirty seconds and a way back to change the address (decision 868). Find my tickets and Your data share them.
- **Your data proves the contact first, then offers two cards**, Download a copy and Delete my data; deleting asks for a second code in its sheet, because the code that downloads can never erase (decisions 319, 869).
- **A problem report is five things**: what it's about as radio cards, what happened in one text, then name, email and phone, under the emergency line that turns into an alert for Safety (decision 870). The cards are one to a row on a phone and two from `sm`, so no kind wraps, and "How we reach you" is a group heading as checkout's are (decision 882).

## Page templates

Every dashboard page is one of a few templates in `apps/dashboard/src/shared/templates/`, so a page
states its shape instead of composing it from `div`s (decision 745). Inside the main column they
follow **the column's own width** through `@container/page` on `<main>`, at the size classes below
(compact < 600, medium 600–839, expanded ≥ 840), so a 1024 window with the sidebar open is medium.

| Template | For | Shape |
|---|---|---|
| `ListTemplate` | Events, Orders, Audience, Issues, Team, an event's lists, every console list | Title, at most one primary and one secondary action, one `ListToolbar` row, then a `DataGrid` that fills the height left and scrolls inside itself. Nothing else above the list |
| `DetailTemplate` | A complaint, an organiser check, a person, a booking | The object's header with its status beside the title, panels in the main column, and supporting facts in a 320px rail (`--container-rail`) from expanded; below it the rail follows the main column. A booking is the one exception: its money rail is 22.5rem, sticky, and leads on a phone (decision 823) |
| `OverviewTemplate` | Home, an event's overview, the console's overview | A sentence as the title, three to five figures, what needs attention (only when there is any, first on a phone), a wide panel beside a narrow one from expanded, then full-width panels |
| Settings | Organisation and account settings, event and console settings | Organisation and account settings are pages under `SettingsLayout` (`shared/settings/`, decision 841): the area's title, then its pages as the dashboard's one strip of tabs stacked over the page at every width, scrolling sideways on a phone with the current one kept in view (decision 900), each page at its own address (`/settings/branding`). The title is 8px over the strip and its hairline 24px over the page (decision 901); a form keeps to `max-w-3xl` under it. A page shows only to someone who can use it. One form per page and one `SaveBar`; a page of switches saves each one as it changes, with a "Saved" toast. Instant actions (connect Stripe, two-step, invite) are rows with a trailing button |
| Focused | Create organisation, create event, the payout check | A step label and `ProgressBar`, one 40rem column (`--container-reading`), Back left and the one primary right |

**One title component per role on the web** (decision 1064). A page's `h1` is `PageTitle` from
`@mela/ui`: `density="app"` 24 semibold in the dashboard and the door, `density="public"` 24 then
30 from `sm` on the storefront. A hero (home, organiser pages) or a listing (events, a city, venue
or artist, the legal pages) is `DisplayTitle`, `size="hero"` 36 to 72 or `"page"` 36 to 48. Lint
refuses any other `Heading level={1}` and any `font-bold`: headings and figures are semibold. A
storefront task page (signing in, an order, a complaint, a family's pages) sits in `PageShell`,
`max-w-lg` or `width="reading"`, 16 at the sides and 24 down, 40 from `sm`.

**A page's title and its actions are one row that wraps** (`PageHeader`, decision 894): the
title flexes from a 10rem basis and wraps its own words, the actions keep their width at the end,
and they take the next line only when the two don't fit. The title's first line is as tall as a
button, so a one-line title and its button share a centre. A description runs under that row, at
the page's width up to a reading measure, never squeezed into the title's share of it (decision 909).

**Words a family reads are Nepali** whatever the dashboard's language: the quote's and receipt's
share texts and a reminder of money due come from `messages/ne/family.json` through `familyWords`
(decision 912), as the pages they link to and the SMS Mela sends are Nepali.

**States, per template.** Loading is that template's skeleton from `shared/skeletons.tsx` or
`shared/event-skeletons.tsx` (`ListPageSkeleton`, `DetailSkeleton`, `OverviewSkeleton`,
`FormPageSkeleton`, `BoardSkeleton`), so a skeleton never promises another page. Empty is
`EmptySection`. A failure inside a shell is `ShellError`, which keeps the navigation and shows the
error's digest as a reference; `app/error.tsx` is the last resort only. If the current user can't be
read for a network reason, the layout renders the shell with a retrying banner (`ShellUnavailable`),
and the API client reads once more after a dropped connection or a 502 or 503 (UX-13).

**Empty states** (`EmptyState`): a bare 24px muted icon, never in a disc; a surface card on a bare
page, nothing inside a card, and a dashed edge only where something can be dropped in
(`isDropTarget`). First use: "No X yet", one sentence on what makes X appear, one action. No
results: no icon, "No X match", never the create action; a phone's list keeps the search's icon
there, and a search or status that finds nothing never says "No X yet" (decision 1083). Not permitted: a lock and "Ask an owner
for access." A draft shows no figures of zero.

**Overlays.** A **page** has its own URL, more than about eight fields, or tabs. A `SheetPanel` reads
or quick-edits one row without losing the list. A `FormSheet` is a create or edit of six fields or
fewer. A `ConfirmDialog` asks before something costly or irreversible. A `Popover` picks one thing
from a short list, such as switching event.

## Organiser experience

### Navigation

The sidebar holds **the workspace, then one event** (decisions 742 and 890): Home; Events, Orders,
Audience, Finance, Issues for ticketing; Calendar, Bookings, Functions, Takings, Halls and prices
for a venue, each group labelled only where an organisation offers both; then Settings, which
holds Team and Activity as pages of its own (decision 841). Its foot is the person's own menu
(decision 893): avatar, name and role, opening a menu headed by who is signed in (words, not a
control), then theme and language, Account settings, **Switch account** (a submenu of the other
accounts on this browser and Add another account), organisation settings, the platform console for
staff, the door app, and signing out of this account or all of them. It collapses to a 56px rail
(Cmd or Ctrl B, remembered in a cookie). The top bar holds the toggle, breadcrumbs for every route
including `/venue/*`, search, notifications, and on a phone the person's menu. Below `lg` search
is an icon button like the bell beside it, and from `lg` a field that opens the palette (decision
895).

**An event's sections are under the sidebar's event select** (decision 890), after ticketing's
own pages: the event in the address, else the one last opened, kept while you visit Orders or
Finance. The select's list searches every event, keeps the current page when switching (Capacity
to Capacity), and ends with New event. Under it are six links: Overview, Tickets, Orders, People,
Event day and Settings. A section with several pages, Tickets (Board, Options, Capacity, Promo
codes), People (Attendees, Guest list) and Event day (Door, Box office, Issues), takes the
section's name as the page's `h1`, its pages as the red-underline strip 8px under it (decisions
896, 900, 901), links with `aria-current`, not HeroUI `Tabs`, because each is a page. A sub-page
adds an `h2` only for actions or words of its own (Options, Capacity, Door, Box office); otherwise
its tab names it.
Inside an event its section is the current link and Events is not. Finance shows Overview, Payouts
and, for rupee organisations, Entertainment tax as tabs over their own routes.

**Only the overview has the event's header**: artwork, name, state, date and place, with at most
one primary and one secondary action, Publish and Preview on a draft, Share once live, the rest in
its `⋯` menu. Every other page of the event starts with its own title, and **the event's crumb shows who it
is** (decision 892): hovering or focusing it shows a card (artwork, name, chips, date and place,
sold of capacity, when sales end, the countdown, Open overview); touching it opens the same card
as a sheet. On a phone the top bar's trail is that crumb alone, in the logo's place. **The event's actions are a
`⋯` beside the select** on every page of it (decision 891): share, preview and view the page,
publish or schedule (saying why Publish waits), duplicate, move back to draft, archive, cancel.
The dialogs they open are drawn once in the shell, for both menus.

**Phones** get a bottom bar of the four places each kind of organisation uses most, plus More,
which opens the full navigation as a bottom sheet, the event's sections and its menu with it. It
hides while typing and on full-height pages.

### Key patterns

| Pattern | Use |
|---|---|
| Buttons | **A button has a shape wherever it stands on its own** (decision 904), from HeroUI's variants: `primary` the one action; `secondary` another action, in the accent's text; `tertiary` a neutral surface, for a toolbar's controls (Filters, a date range, Download, a batch menu, a state filter), Cancel and Back, and any icon-only button beside fields or other buttons, so it matches the controls beside it. `ghost` only inside something that already has a shape: a row's or card's `⋯` (`RowMenu`), an icon in a table row or a chip, a board column's own header, the options in a popover, an inline "i" beside the words it explains, and words that read as a link (Change, a finished step's name). `outline` is not used. A sortable column's chevron sits beside its heading, never at the far end of the row |
| Status tone | One `StatusChip` and one `STATUS_TONES` registry in `packages/ui` (decision 740). Four tones: live (`success`), attention (`warning`), problem (`danger`), neutral (`default`). **Accent is never a status.** Over imagery, `onMedia` draws a solid pill with a tone dot. `status.spec.ts` measures every tone's contrast in both themes |
| Command palette | `⌘K` searches events, pages and actions, with the current event's pages first, and does everything the person's menu and the organisation switcher do. **A new page or account action is added here in the same change** |
| Setup checklist | At the top of a draft's overview, from the API's readiness checks, so it can't disagree with what publishing accepts |
| Live page preview | Preview in the overview's header on a draft, and in the event's menu: side-by-side editing, always dark like the storefront. Phones switch between Edit and Preview |
| Ticket board | Columns by category from 600px of board, each scrolling under its own header; below that, one list grouped by category with a worded Add ticket in each group. The search, then one status filter whose choices carry their counts, on one row (decision 906). Cards move by mouse, touch, arrow keys or a menu; filtering turns dragging off. Fee notes sit in a tooltip beside the title |
| Option list | One list, each row showing how it's answered, its choices with price and stock, and which tickets ask it. Tickets pick options with `FormMultiSelectField` |
| Ticket details | Choosing a ticket opens a drawer: sold, orders, revenue, what's left, 30 days of sales, then its set-up. Door staff see the set-up only |
| Tabs | **Stacked tabs everywhere, in one look** (decision 900): the title, a strip of HeroUI's secondary tabs, then what they open below it, the same on a wide screen as on a phone; never a side column of links. The current tab is marked by the accent's 2px line on a hairline, with no grey pill. A tab has no side padding and the strip a 24px gap, so the first tab's words start on the column's edge, under the title and over the cards; a tab is 40px tall. A strip wider than the screen scrolls sideways with the current tab kept in view, and has no scroll arrows. Pages are `NavTabs` (links), panels on one page are `PageTabs` with `TabList` (HeroUI `Tabs`, `variant="secondary"`); both take their classes from `shared/tab-look.ts`. A title with tabs under it is 8px over them, and the hairline 24px over what they show (decision 901) |
| Tabs or a segmented control | **Tabs move between sections; a segmented control changes what one section shows.** A page's own sections, sub-pages or a list's saved views (Bookings' states with their counts) are tabs. A choice of two to four short things over the same content is `Segmented`: a range (Today, This week, This month), a chart's measure or currency, Cards or Table, Edit or Preview on a phone, how a refund is paid, the language. Where the choice lives in the address it is `LinkSegmented`, the same track and indicator over links |
| Settings | Organisation and account settings are pages, not tabs (decision 841). `UrlTabs` keeps event Settings and Halls and prices on one page with the tab in the address, and `EventForm`'s `tabs` layout is one form across tabs, which opens the first tab with a problem |
| Save bar | `SaveBar` in `shared/forms/save-bar.tsx`, inside the form: hidden until something changes, then "Unsaved changes" with Discard and Save. Where the page has a `SaveBarSlot`, as every settings and account page does, the bar is drawn there, after everything on the page, sticking to the window's foot only while the column runs past it (decision 847); elsewhere it sits at the foot of the form. Above a phone's bottom bar either way, with its two buttons sharing the width under the words in a narrow card. A save refused field by field, by the form's own check or the API's, reads "Couldn't save. Check the fields marked in red." and takes focus to the first of them, whose own words stay under it; a problem with the save as a whole, such as a dropped connection, is said in the bar (decision 902). Leaving asks first: the browser's own question on close or reload, and "Leave without saving?" (Stay or Leave) when a link inside the dashboard is followed (decision 840). An editor in a sheet (a ticket, a promo code, an option group) and the event's settings ask "Discard your changes?" (Keep editing or Discard) when closed by any means or left by a link with changes (`useUnsavedGuard`, `SheetPanel`'s `shouldClose`, decision 1069) |
| Overlays | Every overlay is a HeroUI Sheet from `@mela/ui` (decision 410): `SheetPanel` from the right at 600 and above and from the bottom below; `ConfirmSheet` and `FormSheet` in front at every width, a centred 28rem card on a pointer. `useIsCompactWindow()` is the one window query, because a sheet's edge is a prop |
| Month grid and week strip | The venue calendar (decision 820): from 600px of column a Bikram Sambat month, seven columns from Sunday, a row a hall and a mark a shift in each day; from 840 a Halls timeline beside it; below 600 a week strip over the chosen day's halls in words. A day opens a Day sheet with one action a slot. Marks are shapes, not only colours: free an outline, held a hatch, booked a solid, taken a dot screen (decision 821). One tab stop and arrow keys in each grid. Mela Business shows a phone the whole month, a cell a day with its BS and AD numbers, a dot and a bar, and the chosen day's halls under it (decision 996) |
| Card and table views | Lists that benefit from artwork offer both, remembered in a cookie; a phone always gets cards |
| Page height | `PageFill` (and `ListTemplate` on it) marks `data-page-fill`, so the event layout is exactly as tall as the window |
| Lists | One `DataGrid` in a `ListScope` under one `ListToolbar`. Search, filters, sort and page live in the address; old rows dim until new ones arrive. A filter that finds nothing says what to try |
| Undo toast | For safe reversible actions only, past tense, five words or fewer |
| Confirm by typing | Only for cancelling an event with sales, closing an organisation, deleting an account |

HeroUI's Command, DataGrid, Filters and Segment are Pro items, so we build our own on the free
parts, following Pro's shapes. `Segmented`, on `ToggleButtonGroup`, is every choice of two to four
short things, and `LinkSegmented` the same over links. An order opens in a drawer at `?order=`. A drawer's whole-form errors sit in its
footer; `useFocusOnChange` takes focus to a replaced view's heading. Event times are entered as
wall-clock time in the event's zone and stored in UTC. A switch, tick box or radio puts its control
and `Label` inside `Content`.

### Event overview

It shows the state the event is in (decision 746).

- **Draft:** what is left to publish (the schedule notice and the setup checklist), then its tickets
  by category, read-only, linking to Tickets. No figures, no chart.
- **On sale, ended, cancelled or archived:** a notice for the last two; four figures in one divided
  card (Revenue, Sold, Left to sell, the countdown); Needs your attention when something does; Sales
  over time beside Coming up; Capacity beside the top five sellers.

**Only show totals that are true.** A ticket's `stock` is its tightest pool, so tickets on a shared
pool report the same numbers and pools can overlap. Never add `stock.sold` across tickets or
multiply it by a price; stock totals come from one pool. Sold, revenue and sales over time come
from orders, and refunds count in none of them. **Never add two currencies** (decision 431).

Charts use `--accent` for sold, `--muted` for held and `--default` for what's left, and every chart
states its numbers in text. Recharts draws only what needs a pointer; capacity, top sellers and
sparklines are HTML or SVG from the server.

### Promotions, audit log, home

- **Promo codes:** a table with discount, tickets, uses and status, edited in a drawer. A used code
  can't be deleted. Door staff can't see codes.
- **Audit log** (Settings › Activity): plain sentences, newest first, owners and admins only, filters as links.
- **Home:** answers in five seconds how sales are, what needs doing and what's next. A sentence as
  the title; the organisation is named under it only for someone in several.

## Layout across devices

**The page skeleton is set by the window, and everything that fills a cell of it by its own
width**: media queries for the shell, container queries for the rest (decision 394). The main
column is the window less the 240px sidebar (from `lg`) and its padding, so 768 and 1024 hand a
page the same 736px, and collapsing the sidebar hands back 184px no window breakpoint notices.

| Class | Width | A list | A form |
|---|---|---|---|
| Compact | < 600 | Ledger lines | One column |
| Medium | 600–839 | Table: row header and `roomy` columns | One column |
| Expanded | 840–1199 | adds `wide` | Two columns where fields pair |
| Large | ≥ 1200 | adds `widest` | Two columns |

The tokens are `--container-medium`, `--container-expanded` and `--container-large`, spelt
`@medium/page:`, `@expanded/grid:` and so on. `DataGrid` names `@container/grid`, the board
`@container/board`, and the main column `@container/page`.

**Compact is a different shape, never a worse account.** A row becomes a ledger line that carries
every field. Rules:

- No window breakpoint on a component inside the shell; give it a named container.
- **Restyle one markup; never render the shape twice**, or every value is in the document twice.
- Label a card's lines with `content: attr(data-label)`, not a span per cell.
- Decide the shape in CSS, not with a `ResizeObserver`, which paints a wrong frame first.
- A container must not resize itself from its own query. Query the wrapper.
- Test by the component's width: the same window is two size classes with the sidebar open and shut.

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

## Mela Business on a phone

The native apps' own design system (decision 1015), on HeroUI Native and the components in
`packages/native/src/ui`, studied from HeroUI Pro's native kit and its KPI, ItemCard, EmptyState
and TrendChip patterns, rebuilt on the free parts. The web's colours stay; the phone's shapes,
spacing and type are its own. **Compose screens from these parts; don't restyle a HeroUI component
or write a one-off row, card or empty state.**

**Shapes.** HeroUI Native's own radius (`packages/native/shape.css`): cards and buttons 24, chips
12, fields 14, tiles 12 to 16, all continuous corners. The web's 2px base drew a phone screen as a
web page in a frame. Nested shapes take a smaller radius than what holds them.

**Plain lists, not boxes.** A list of things (orders, bookings, events, issues, payments, what's
coming up) is plain: its rows run the screen's width on the page's own ground, 20 in, a hairline
between each starting under the words, as iOS's Mail lists a mailbox. Only a group of settings or a
sheet's choices sits on an inset card, as iOS's Settings draws one. **One look per page**: a tab or a
detail page is plain throughout, a sheet or Settings inset throughout, so every row's icon starts
at the same edge. A card inside the margin took 16 more points each side from every row, and with a
40-point tile and a chevron the words had about 250 points, so they wrapped everywhere.

**Words never wrap in a row.** A row's title is one line (two only for a name that needs it) and
its subtitle one line; `ListRow` refuses more. **A state is a word, not a chip**: Held, Overdue,
Draft, Revoked or Paid leads the subtitle in its colour (`subtitleTone`: amber, red, green), and the
usual state (Confirmed, Paid, Published) says nothing. A row never stacks a figure and a chip at its
end. Leading tiles only where rows are of different kinds; a list of one kind leads with nothing, a
date leaf or the hours (`TimeTile`). An explanation is the section's footnote (`Section` `footer`).

**Spacing, on a 4-point grid.**

| Where | Points | Class |
|---|---|---|
| Screen edges | 20 | `px-5` (from `TabScroll`, `RunningPage`, `SheetPage`, `PagedList`) |
| Between a page's sections | 20 | `gap-5`, set by the page frame (decision 1080) |
| A section's heading to its content | 8 | `gap-2`, set by `Section` |
| Inside a card | 16 | `p-4` |
| A row | 20 across on a plain list, 16 on a card, 8 down, at least 48 tall | set by `ListRow` |
| A list's count over its rows | 12 under the filters | `PagedList`'s `summary` |
| A form's row | 16 across, at least 48 tall, a hairline under the words between rows | set by `FormGroup` |
| A page's end | 12 past the home bar or tab bar | iOS's automatic insets do the rest (`SCROLLS_BELOW_HEADER`) |
| A fitted sheet | 20 on every side, its foot too | `Sheet` reaches into the inset iOS adds |

**Type, Material 3's sizes, which in Inter read as iOS's text styles** (`packages/native/type.css`,
decision 1082, replacing 1015's step down). Inter's tall x-height draws 16 as San Francisco draws
17, so body 16 on 24 is iOS's body and Material's body large; the step down to 15 read small on a
real phone. The scale is every size the phone draws, in Tailwind's names, and a screen never writes
one of its own: lint refuses `text-[Npx]` and `leading-[Npx]`.

| Step | Size / line | For |
|---|---|---|
| `text-xs` | 12 / 16 | a caption, a badge, a date tile's month; the floor for anything read |
| `text-sm` | 14 / 20 | a row's subtitle, a note, a chip, a segment, a group's heading |
| `text-base` | 16 / 24 | body, a row's title (medium), a field, a button |
| `text-lg` | 18 / 28 | a section's heading (semibold) |
| `text-xl` | 20 / 28 | a sheet's title |
| `text-2xl` | 22 | a pushed page's title (`ScreenTitle variant="page"`) |
| `text-3xl` | 28 | a tab's title in Mela Business, a public page a link opens, a one-moment screen (`"title"`) |
| `text-4xl` | 32 | a headline figure (`HeadlineFigure`) |
| `text-5xl` | 34 | a tab's title in Mela (`"large"`) |
| `text-6xl` | 45 | the door's verdict |

Two buttons side by side each take half the width, so each label is written to fit its half at
16 with the button's padding kept: "Add payment", not "Record a payment". Words get shorter; type
never shrinks to fit a button (decision 1082, the owner's call). A segmented
control is 42 points tall and a filter pill 36.

From 28 up the line is 1.25, so Devanagari's marks clear the next line. A screen's title is always
`ScreenTitle`, bold: a pushed page's (a booking, an order, an issue) sits over its state chip, its
facts 13 muted under it. A headline figure has no card; grouped figures 2 to 4 share one
(`StatGroup`). Dates in rows are short ("17 Mangsir", "today, 18:00": `useShortDay`,
`useShortWhen`).

**A fault and an unknown address.** Each app's root stack draws `ScreenError` when a screen throws
(what happened, Try again, the app around it kept) and `+not-found` for a route it doesn't have,
from `@mela/native/ui/route-states` (decision 1064).

**Colour.** Red is what you press and the chosen thing: the primary button, "See all", a selected
bar, today's date leaf, the tick on the organisation in use. States take green, amber and red words
and tiles only for what they mean; a trend is green up and red down. Everything else is the
neutrals: a filter chosen is the text colour reversed, not red. An action row (Release the hold)
stays in the body colour, as the house's accent is red and would read as a danger.

**Lists that grow (decision 1015).** No control may grow with data. Two or three fixed answers are
a `Segment`; up to eight short ones pills in one row that scrolls sideways (`FilterBar`,
`ChoiceField`); anything read from data (the team, a venue's packages, an event's tickets, the
months a report covers, the gates) is a picker field (`SelectField`, through `Choice` or
`ChoiceField` with `isOpenEnded`), a menu by the field, or past eight a sheet with a search. Several
answers from such a list are a picker field too (`ChoicesField`): the field says what's chosen in a
line ("Weekend Pass and 3 more") and opens a sheet to tick them, with a search past eight; a form
never lists data inline (decision 1080). A list section on a page shows five and a
"See all"; a long list pages (`PagedList`). A phone number carries its country code inside the
field (`PhoneField`), however many countries there are.

**Sheets.** A form of a few rows is a fitted sheet at the foot of the screen, as tall as what it
holds, with its title and a close mark (`FormSheet`, `FITTED_SHEETS`); anything that scrolls or
holds a list is a page sheet with Cancel in the bar (`SheetPage`). The sheet's one job takes focus
as it opens: the keyboard is already up on the field. **On iOS the page blurs behind a short
sheet** (decision 1082), as HeroUI Pro's sheets and iOS's pickers set what's chosen apart: a
picker's or a menu's sheet blurs natively (`BLURRED_BACKDROP`), a fitted form sheet over a blur the
root draws while it's up (`SheetBackdrop`). **Android keeps Material's scrim behind every sheet**
(decision 1083): its window blur hides the page entirely at iOS's strength, and a phone that can't
blur paints the page solid grey.

**What a row offers (decision 1082).** A row that stands for a thing with things to do has them
behind a long press (`ListRow`'s `menu`): iOS's own context menu, the row lifted over the blurred
page, or on Android the same bottom sheet its ellipsis opens, each action with its icon (1083).
The menu is the thing's page's own
actions, "Open" first and anything that ends something last, in red. A busy list's rows also swipe
(`swipes`), as Mail's and Reminders' do: from the end one or two of the quickest actions (Record a
payment, Resend tickets), from the start at most one (Call), and only on a tab's own list, since a
pushed page swipes back from its start. The actions are drawn only while the row is moved (1083).
One row is open at a time, a tick marks it opening, and
VoiceOver and TalkBack reach every one of these as the row's own actions. A long list says how many
it holds over its rows ("21 bookings", `summary`), and each status pill its count.

**Motion (decision 1082).** A page arrives up and in (`Reveal`); a list's first screenful fades in
row after row as it replaces its skeleton; an empty or unread list's words fade in, centred in the
space its page leaves; a swipe's actions grow in with the row; a saved change taps the phone as its
toast says so and a refusal buzzes (`useToast` from `@mela/native/toast`). All of it honours the
phone's Reduce Motion, through Reanimated.

**Forms are grouped (decision 1080).** A form is cards of rows, as iOS's Settings, Calendar and
Contacts lay one out and HeroUI's ListGroup draws one, not a column of labels over boxes: a
`FormGroup` holds the fields that belong together, its few words over it (`text-sm` semibold, muted)
and its explanation under it, and every field inside it draws itself as a row of 48 points, its
name at the start and its answer at the end. `FormField` types at the row's end (a note or a
paragraph under its name, across the row); `SelectField` and `ChoiceField` show the choice in the
muted colour with iOS's up-and-down mark and open a menu by it (two or three short answers are a
`Segment` under the name); `ChoicesField` says what's chosen and opens its sheet; `SwitchRow` is a
yes or no with its line of explanation; `DateTimeField` shows the day and the time as two pills, as
iOS's Calendar does. A field's own explanation is a line under its row, a group's under the card.
The card is what stands out from the page in both themes, so a row draws no box. A tap anywhere
on a field's row, its label too, puts the cursor in it, and a tap on a switch row's words flips it
(decision 1082). Outside a group
(sign-in, a one-field fitted sheet, Mela's checkout) a field keeps its label over a boxed input,
with a hairline edge in both themes (`fields.css`), and focus draws its edge in the text colour, not
the accent: a red ring read as a refusal before anything was typed. An amount carries its currency
before the figure (`prefix`) and, where the likely answer is known, taps that fill it (the next
instalment, everything due). A count steps with round buttons (`Stepper`). A value that is usually
empty shows an example (`placeholder`).

**Dates and times (decision 1080)** are chosen in a sheet, as HeroUI Pro's DatePicker and iOS's
Calendar choose them: the field's day and time pills each open the sheet on their pane, a month
(`Calendar`: 40-point day circles, the chosen one filled in the accent, today's number in it, the
month stepped by its buttons or a swipe) and iOS's time wheel, five minutes a step. A day chosen
moves on to the time. Done keeps the draft and a drag down leaves the field as it was; a field that
may be empty has Clear. Everything is on the event's or the venue's clock, never the phone's, and a
palace's days carry their Bikram Sambat day under the AD one, Sunday first.

**Reordering (decision 1080).** What buyers see in an order the organiser sets (tickets in their
categories, the categories) is dragged into place: each row leads with a grip
(`react-native-sortables`), the row lifts with a tick of the phone, and lands where it's dropped
before the API answers, which then confirms it. The categories reorder in a sheet of their own from
the page's menu. Move up and down stay in each row's menu for VoiceOver and TalkBack.

**A page's actions are in its bar (decision 1080).** A pushed page's one job (add a promo code, a
guest, a pool) is a symbol at the bar's end in the accent, and anything else (upload a CSV, share a
list, reorder) is in a menu behind an ellipsis beside it (`HeaderActions`), as iOS's Mail and
Reminders do, so a list starts at the top of its page rather than under a full-width button. A
form's own Save stays at its foot.

**The brand colour (decision 1080).** The organisation in use's colour (`Branding`) is Mela
Business's accent, as it is the dashboard's: the buttons, links, chosen things, focused fields and
the tab in use, in both themes (`applyBrandColour`, `@mela/native/brand`). In Mela, an organiser's
event, organiser and checkout pages wear that organiser's colour while they're on top, as the
storefront's do, and the house red returns as they're left. Danger, success and warning keep their
own colours, and every brand colour holds white text at 4.5:1 (`branding.ts`).

**Loading is in the shape of what's coming (decision 1080).** A list's first load is its rows
(`RowsSkeleton`); a pushed page's is its chip, title, figure card and rows (`DetailSkeleton`, the
default of `RunningPage`); a sheet's form is its groups (`FormSkeleton`); a rail of posters, an
event's page, a ticket, a month and a conversation each have their own (`PostersSkeleton`,
`HeroSkeleton`, `TicketSkeleton`, `CalendarSkeleton`, `ThreadSkeleton`).

**The bar and chips.** On iOS 26 a header item sits in the bar's own glass capsule, so it draws no
fill of its own: a pill inside it reads as two (Mela's hold clock is its icon and figure on the
glass, amber in both under two minutes). A chip that opens something, such as an artist in a
line-up, is 44 points high, Apple's least to tap, with its avatar the same 4 points in on every
side, so it sits in the chip's round end.

**The parts.**

| Part | Use it for |
|---|---|
| `TabHeader`, `HeaderAction` | Every tab: the organisation pill and the account, a muted line of what the page is of, the large title, one action as a round "+" or a pill with its words |
| `Section` | A titled group: its heading, "See all" or its one action as a link on that line, a footnote under it |
| `ListCard` + `ListRow` | Every list, `plain` or `inset`; `pressOpens` says what a press does: a page (chevron), a menu (ellipsis) or an action after a yes (nothing); `isSelected` makes a choice list with no chevrons; `accessory` a control of its own (Call, Remind) |
| `PagedList` | A tab's long list, on FlashList |
| `HeadlineFigure`, `StatGroup`, `StatCard`, `TrendChip` | A page's figure with its footnote; two to four figures on one card; a figure with its days |
| `BarChart`, `Sparkline` | Days of a figure. A thumb runs along the bars to read each day |
| `ActionTile` | A way into a mode of work (the door, the box office), two to a row |
| `Notice` | An offer, as iOS's TipKit draws a tip: its symbol, a short title, a close mark, the action as a link; or a quiet state line (offline) |
| `EmptyState`, `ErrorState` | Bare and centred in the space its page leaves where it fills a page; `isInline`, a row's size, where it stands in for one section |
| `RowMenu`, `RowSwipes` (`row-actions`) | A row's long-press menu and its swipes, through `ListRow`'s `menu` and `swipes` |
| `RowsSkeleton`, `StatsSkeleton`, `DetailSkeleton`, `FormSkeleton`, `PostersSkeleton`, `HeroSkeleton`, `TicketSkeleton`, `CalendarSkeleton`, `ThreadSkeleton` | Every first load, in the shape of what's coming |
| `Segment`, `FilterBar`, `TogglePill` | View choices; filters scrolling sideways; an on-or-off filter beside them |
| `FormGroup`, `FieldRow`, `SwitchRow`, `ValueRow`, `WideRow` | A form's cards and their rows |
| `SelectField`, `ChoicesField`, `DateTimeField`, `PhoneField`, `Stepper` | The form parts above; `SelectField` is in `packages/native`, each app wrapping it in its own words (1115) |
| `PickerSheet`, `Calendar` | A choice made in a sheet: a list to tick, a month, a time |
| `HeaderActions` | A pushed page's "+" and its menu, in the bar |
| `IconTile`, `DateTile`, `TimeTile`, `ProgressBar`, `Icon` | Leading marks, a day as a leaf, a function's hours, how far along, the icons |

**Icons** are SF Symbols on iOS and Material Symbols on Android, through `Icon` and its registry
of names by meaning (`ICONS` in `ui/icon.tsx`), so both are type-checked and match the tab bar.
Icons are decorative: whatever holds them names the action. Every row of a kind of thing leads with
one; a verb button may carry one; a section heading never does.

**Motion.** A page arrives once, up 10 points and in over 260 ms (`Reveal`); charts and progress
draw in over 460 ms; the live dot breathes; rows light on press and cards press in to 98%; a
choice ticks the phone's haptic. Each respects reduced motion, and all of it is off in tests
(`useMotion`, beside HeroUI Native's switch in `Providers`).

**Fast.** React Compiler memoises every component. A new range, search or filter keeps the last
answer on screen until its own arrives (`placeholderData: keepPreviousData`), so nothing blanks.
Long lists recycle with FlashList. A first load shows its skeleton at once.

**Connected.** Every figure, line and "See all" opens where its detail lives: Revenue opens Money,
Orders the Orders tab, an attention line its event, a report Issues, coming up the event.

**On Android.** Both apps run the same screens on Material's own parts where Android has them.
The tab bar names every tab (Material labels only the one in use by default, and five icons alone
read as nothing) and its pill and ripple are the house red, from `useTabBarLook` in
`ui/tab-bar.tsx`. A page whose iOS header carries a search field draws its own large title with
the field always in view, as Android's toolbar has no large title and keeps search behind an icon.
A page with fields and a foot sits in `KeyboardFrame`, which pads on both platforms, since the
apps draw edge to edge and Android no longer shrinks the window for the keyboard (decision 1053).
Android's top app bar has its own buttons (`BarButton`): a sheet's close mark at its start, a page's
actions at its end, on filled circles over artwork; a menu is Material's bottom sheet (`MenuHost`),
never the alert, which holds three buttons; native dialogs (the time, an alert's buttons) are in
ink, as a brand colour chosen at run time can't reach them (decision 1081).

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

- **A hint is eight words or fewer and never restates its label.** Longer goes in a tooltip behind an info button, or in doc 19.
- **A description is twelve words or fewer, and no message runs past 120 characters**, except a plural or select message and the storefront's legal and marketing prose. `pnpm lint:copy` holds all three rules on every app's English messages (decision 813).
- **A page title has a lead only when it adds a fact** the title and the page don't show: a period, a scope, a zone.
- **Buttons are verbs**, plus a noun only where the verb alone is ambiguous. Never Submit, OK or Open.
- **One network-error vocabulary:** "Couldn't load this page" and "Check your connection, then try again", with a second sentence only where money needs reassurance.

### A list's own furniture

- **A section's action sits beside its title, and the description runs under both** -- one
  `SectionHeader`, used by `Panel` and by any page with the same shape. A title and an action are
  short and always fit a row together; the prose is what wants the full width, and a wrapping row
  drops the action below it at the start of a line (decision 399).
- **Any heading with actions is one wrapping row** (decision 905): the title keeps its own width
  and grows into what is left, the actions never shrink, and they move under the title only when
  the two don't fit on one line, never into a column switched on at a breakpoint. A title too long
  for the row wraps its own words. `SectionHeader` is the model; a label beside its value
  (`Fact`'s `beside`) and a QR code beside its key wrap the same way, from a 12rem basis.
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
- **A sheet carries its own close button** (`SheetShell` renders it once), because a phone has no Escape and little page behind it; a `ConfirmSheet` has none, since Cancel is the way out. A phone sheet has a drag handle as the affordance (dismissal is native scroll snapping), its title and cross share one line under it, and its last line ends 24px up or above the home indicator (decisions 402, 410).
- Status never shown by colour alone (every chip has its word; a calendar state has a word or a pattern), and never on two lines: `.chip` is `nowrap` here, because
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
