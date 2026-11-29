# Architecture decision records

The decisions the rest of the system leans on, each with its context and its consequences. The
[decision log](../14-decision-log.md) holds every decision, small ones included, and the numbers
code comments cite; each record below names the log entries it summarises.

| # | Decision | Log |
|---|---|---|
| [0001](0001-modular-monolith.md) | One NestJS modular monolith, run as an API and a worker | 001, 013 |
| [0002](0002-inventory-in-the-database.md) | Capacity is guarded by the database, not the application | 009 |
| [0003](0003-tenancy.md) | Shared-schema multi-tenancy that fails closed | 012 |
| [0004](0004-transactional-outbox.md) | Side effects leave through a transactional outbox | 010 |
| [0005](0005-money.md) | Money is integers with a currency, and the server prices everything | 011, 432, 731 |
| [0006](0006-ticket-credentials.md) | Tickets are signed with derived keys and scan offline | 014 |
| [0007](0007-payment-providers.md) | Stripe Connect direct charges, behind a provider seam | 008, 427 |
| [0008](0008-authorization.md) | Every endpoint is denied until it declares who may call it | 007 |
| [0009](0009-manual-releases.md) | Releases are manual and gated until Mela earns money (superseded by 0016) | 614, 800 |
| [0010](0010-two-product-lines.md) | Party-palace bookings are a second product on the same platform | 660 to 669 |
| [0011](0011-native-apps.md) | Two native apps on Expo, sharing the platform's contracts | 966 to 972, 975 to 981 |
| [0012](0012-buyer-accounts.md) | Buyers have accounts, which reach orders through the contacts they prove | 973 |
| [0013](0013-occasions.md) | A family's function is its own root, scoped to the people the family trusts (proposed) | 1100 |
| [0014](0014-one-account-and-the-personal-console.md) | One account for everyone, and a personal workspace in the dashboard for families (its workspace superseded by 0015) | 1122 |
| [0015](0015-takers-and-providers.md) | Takers and providers, one passwordless way in, and invitations that travel | 1128-1132 |
| [0016](0016-public-repository-and-ci.md) | The repository is public, CI runs on every push, and a release needs CI's pass | 1138, 1139 |
