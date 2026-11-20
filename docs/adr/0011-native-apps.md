# 0011. Two native apps on Expo, sharing the platform's contracts

**Status:** Accepted · Log: 966 to 972, 975 to 981

## Context

Mela's buyers, families, organisers, palace staff and door staff all work on phones, and the web
apps serve them in a browser. A browser can't print to a Bluetooth printer on iOS, buzz on an
iPhone, push to an iPhone that hasn't added the site to its home screen, or decode a QR code inside
the camera pipeline. The owner wants proper apps before launch, holding every flow the three web
apps have.

## Decision

Two apps built with Expo (SDK 58, React Native 0.88, Hermes V1, the New Architecture):

- **Mela**, for buyers, families and their guests;
- **Mela Business**, for organisers, palace staff, the door, the box office and Mela's console.

How they are built:

- Components are HeroUI Native at HeroUI's defaults, with Mela's tokens taken from the same source
  as the web theme.
- Both apps call the API directly, through the generated client and TanStack Query.
- Each keeps its offline data in a SQLCipher database whose key is in the Keychain or Keystore.
- Only door scans and gifts are written offline. The door's rules move to `@mela/door-core`, which
  the web door runs too.
- Push goes from the worker's outbox through Expo's service.
- Releases stay manual and gated (ADR 0009).

Mela Business is built first.

## Consequences

- `contracts`, `pricing`, `i18n` and the API client serve four frontends, so they must stay free
  of Node, DOM and Next.js code.
- React Native fixes its own React version, so the apps have a pnpm catalog of their own (decision
  968).
- Hermes lacks some of `Intl`, so `@mela/i18n`'s output is proved equal on device.
- Two store listings, two review queues and two privacy labels to keep. A personal Play account
  adds a 14-day closed test before each app goes public.
- Every page still works on the web, and the web door remains as a fallback.
