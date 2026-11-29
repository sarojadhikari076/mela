# 0015. Takers and providers, one passwordless way in, and invitations that travel

**Status:** Accepted · Log: 1128 to 1132 · Supersedes ADR 0014's third and fifth decisions, and its
"Mela follows the same shape" sixth, in part

## Context

ADR 0014 gave every person one account and put a family's functions and contacts in the
dashboard's personal workspace, Mine. On 25 Nov 2026 the owner tested it and found three things
wrong. Signing in had grown complicated: a password or a code, two-step after a password, a
"first password" before a code's account could own anything, a reset flow, and refusals that
sent people from one to the other. The family's screens sat in the business app, beside the
event and palace consoles, when the people who plan a function are the same people who buy a
ticket: they are Mela's app users, not its businesses. And A4's contacts and A5's picker invited
households, but nothing then reached the guests: the family still copied each link by hand.

The owner set out the product in their own words: sign in or up by email, phone, Google or Apple
(Facebook later) with a code or a magic link and no password, two-step kept for the roles that
need it; import contacts from the phone or add them by hand, send invitations to them by email or
phone, with a guest who has Mela hearing in the app and everyone else by email or text with the
app's link, and share the function or the invitation to chats, groups and posts, so the platform
connects people and markets itself; and keep service takers and service providers apart.

## Decision

1. **Two sides, each with an app and a web.** People who *take* what Mela's providers offer
   (buyers, families planning functions, their guests) use **Mela** and the **storefront**, whose
   signed-in area `/me` holds Home, Functions, Invitations, Contacts, Tickets and Account, the
   same things in the same order as Mela's tabs. People who *provide* (event organisers, party
   palaces, and the vendors, photographers, makeup artists and artists doc 24 brings) use **Mela
   Business** and the **dashboard**, with the door app beside them. One account serves both
   sides. The dashboard has no personal workspace: a signed-in person with no organisation is
   asked to set up their business and pointed to Mela for their own functions and tickets.
2. **One passwordless way in, everywhere.** Every app signs in *or* up the same way: a six-digit
   code emailed (the email carries a button that signs in at a press on the web page that asked,
   its address and code after the `#`), a code texted to a mobile in a country Mela texts, Google,
   or Apple. Nobody has a password: Better Auth's email and password are off, every credential
   account was deleted, and there is no reset, change or first password. Google or Apple, vouching
   for an address, joins the account that already has it; an account whose address nobody proved
   loses its other sessions as it is joined.
3. **Two-step per session, for the roles that need it.** Owners, admins and finance, for protected
   work (refunds, payout accounts, the team; decision 596), and Mela staff, for the console. A
   session records how it began (`CODE`, `GOOGLE`, `APPLE`) and when it passed two-step. A code
   proves an inbox or a phone, so a code's session passes the authenticator app once before
   protected work (403 `TWO_STEP_NEEDED`; `TWO_FACTOR_REQUIRED` when the app isn't set up yet,
   which needs no password now); Google's or Apple's passes as it is (decision 249, unchanged).
4. **Invitations travel.** Contacts keep a mobile and an address. Mela brings them in from the
   phone's address book, sending only the people picked, or they are added by hand. A function's
   guests are picked from contacts. **Send invitations** delivers each household's own link by the
   best way Mela has: a push and the guest's own Invitations when a Mela account has proved the
   household's mobile or address; else an email with the link and the app's; else a text where the
   function's organisation texts (a palace on its plan; Mela's functions organisation when the
   owner switches its texts on). A household with neither is sent its link from the family's phone.
5. **A public invitation.** A function can be shared to any chat, group or post as
   `/invite/<code>` on the storefront: its name, day and place, never its guests, people or money,
   with Mela's app and "plan your own" beside it.

## Consequences

- The storefront's session now reaches the takers' routes (`/v1/account`, `/v1/occasions`,
  `/v1/contacts`, `/v1/family`), and still never an organisation's (decision 1046's split holds).
- Every browser test and API test signs in by a code; seeded people sign in by a code to their
  address, which lands in Mailpit. Production's demo staff sign in by codes to their addresses,
  which must reach a real inbox before the next release (doc 20).
- Texts cost money: invitations are texted only where an organisation's plan already pays for and
  limits them; email and the app's push carry the rest.
- Contacts from a phone are personal data about people who are not Mela's users: only those the
  person picks are sent, kept as the account's own, in its export and erased with it (doc 09).
- Google and Apple sign-in in the native apps wait for M0's developer accounts and credentials;
  until then the apps offer the codes, as before.

## Alternatives considered

- **Keep Mine in the dashboard** (ADR 0014): one console shell, but it puts the people who buy and
  plan in the businesses' app, against how Mela's two apps already divide them.
- **A third web app for families:** a clean split, but a fourth Next.js app to run and keep in step,
  when the storefront already is the takers' web and holds their account.
- **Keep passwords beside codes:** familiar to some, but it doubled every flow and let a password
  stand in for a second factor; codes and the providers cover everyone.
- **Two-step for every session of a privileged account:** stronger, but it would make a palace
  owner's every phone sign-in a two-code chore for reading a calendar; the session rule asks once,
  only for protected work, as decision 596 already did.
