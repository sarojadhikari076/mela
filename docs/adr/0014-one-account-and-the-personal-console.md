# 0014. One account for everyone, and a personal workspace in the dashboard for families

**Status:** Accepted · Log: 1122 · Its third, fifth and sixth decisions superseded in part by ADR 0015
(25 Nov 2026): the family's console is the storefront's `/me`, and nobody has a password

## Context

Three ways of being someone grew up side by side. Organisers and staff are Better Auth users in the
dashboard, with organisations, roles and two-step sign-in (ADR 0008). Buyers became the same kind
of user, with no organisation, signing in on the storefront and in Mela by email and password, a
code by email or by text, Google or Apple (ADR 0012). Families, though, are proved numbers: a code
texted to a mobile makes a seven-day proof that opens the family page and `/v1/occasions` (ADR 0013,
decision 1105), and the storefront's `/functions` and `/f` are pages built around that proof, one
long page per function, each guest list starting empty.

On 25 Nov 2026 the owner looked at the family flow and asked for it to be a console like the palace
and event consoles: functions listed with their history, relatives kept once and invited to the
next function by picking them, the sagun book and invitations in one place. They chose that it
live in the dashboard app, owned by a Mela account, and that sign-in be one set of methods for
everyone: email, phone, Google and Apple.

## Decision

1. **One account per person.** Every person is one Better Auth user, whatever they do on Mela. Every
   app that signs people in (the dashboard, the storefront, Mela, Mela Business) offers the same
   five ways: email and password, a code by email, a code by text to a mobile Mela can text, Google
   and Apple. Two-step stays for organisation roles that need it (decision 1017's rule).
2. **An account reaches functions through the mobiles it has proved**, as it reaches orders through
   its contacts (ADR 0012). Members stay keyed by mobile, so a host can add a co-host by number
   before that person has an account; whoever proves the number, by an account's code, reaches the
   function. `/v1/occasions` accepts the account's session. The family proof stays only for what
   has no account behind it: Mela builds already on phones, until their minimum version moves
   (K1.8's rule), and nothing new is built on it.
3. **The dashboard has a personal workspace.** Beside each organisation in the workspace switcher
   is **Mine**: Home (what is due, what is next), Functions (planning, past and cancelled, with
   filters), a function's own console (overview, plan, ceremonies, guests, vendors and money,
   sagun, page from abroad, people), Contacts, Invitations (the functions others invited them to,
   K6), and Tickets (their orders). An account with no organisation lands there instead of being
   asked to create one; creating an organisation stays one click away. It is the dashboard's own
   shell, lists, tables, filters and sheets, so it looks and works like the palace console.
4. **Contacts belong to the account.** A contact is a household the account keeps: a name, how
   many it usually invites, an optional mobile, and the account's own tags (mother's side, father's
   side, office). A function's households point at the contact they came from and keep their own
   copy of the name and count, so a contact changed later rewrites no past invitation. Inviting is
   picking contacts; a contact's page shows every function it was invited to, its answers, and the
   sagun received from and given to it. A co-host invites from their own contacts. Contacts are
   the account's personal data: in its export, erased with it, never shared with a co-host.
5. **The storefront keeps what is public:** the landing pages that sell functions to families,
   each household's own link, the page from abroad and the hall screen. `/functions` and `/f`
   become doors into the dashboard's workspace.
6. **Mela follows the same shape** on the phone: signing in the same five ways, Functions from
   the account, the contacts picker when inviting.

## Consequences

- ADR 0013's family proof becomes a compatibility path with an end date, not the family's
  identity; decision 1105's objection to `/v1/me` (accounts and occasions importing each other) is
  met with a port in `core`, as `OccasionMemberLookup` is, not by keeping families off accounts.
- The dashboard serves the public, not only businesses: its sign-up must be as light as Mela's (a
  code to a mobile, no organisation), its words must work for a family in Nepali, and its pages
  must work on a phone, as the storefront's do.
- A person who sells tickets and also plans their son's bratabandha uses one account and switches
  workspace, as they would switch organisation.
- Texted codes for sign-in cost money as they do now: the same `CodeAllowance` limits and
  countries apply on every surface.
- Contacts make the sagun book's "earlier" exact rather than matched by name (decision 956).
- Doc 09's privacy rows, the legal pages and the account's export change when contacts are built.

## Alternatives considered

- **The family console on the storefront, in the dashboard's style** (recommended before the owner
  chose): keeps families out of the business app, but builds a second console shell to maintain.
- **Families as organisations** (rejected in ADR 0013 and again here): every business list and
  plan would have to leave out thousands of families.
- **Contacts keyed by the host's mobile**, as `GivenGift` is: no account needed, but two numbers
  can't be merged and a changed number loses its history.
