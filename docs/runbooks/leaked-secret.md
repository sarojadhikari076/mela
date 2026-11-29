# A secret got out

**You are here if:** a key, token or password has been committed, pasted, screenshotted, or sent
somewhere it should not have been.

## Rotate first. Work out the damage second.

| Secret | Rotate where | Blast radius |
|---|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys. Roll it, then set the new one | Whoever has it can take payments and move money. **Roll it immediately** |
| `STRIPE_WEBHOOK_SECRET`, `STRIPE_ACCOUNT_WEBHOOK_SECRET` | Each endpoint in Stripe | Whoever has it can forge a payment event: a fake "paid" becomes real tickets |
| `BETTER_AUTH_SECRET` | Generate with `openssl rand -base64 32`, **after the steps below** | Signs sessions and encrypts reset tokens. Rotating signs everyone out, which is the right price. Without `PAYOUT_SEAL_KEYS` it also keys the sealed bank account numbers |
| `PAYOUT_SEAL_KEYS` | Put a new `id:base64` key first, deploy, run `pnpm payouts:reseal`, then drop the old key | Opens organisers' sealed bank account numbers and families' sagun ledgers (decision 954), given a copy of the database too |
| `DATABASE_URL` password | Neon → roles | Everything. Rotate, then check Neon's query history for what was read |
| `RESEND_API_KEY` | Resend → API keys | Whoever has it can send email as you, which is a phishing engine aimed at your buyers |
| `STORAGE_SECRET_ACCESS_KEY` | Cloudflare R2 → API tokens | Can read the private uploads bucket and write the public one |
| `TICKET_SIGNING_SECRET` | **Not during an event** | See below |
| A person's inbox, phone or session | Sign out everywhere else from Security, and turn on two-step if their role allows it (ADR 0015: a code to that inbox or phone is the way in) | Their account, and anything their role can reach |

## Before rotating `BETTER_AUTH_SECRET`

Bank account numbers sealed before `PAYOUT_SEAL_KEYS` was set (`v1.` values) open only with the
key derived from the current `BETTER_AUTH_SECRET` (decision 809). Rotate it straight away and they
can't be read again: owners would have to type their accounts in once more.

1. If `PAYOUT_SEAL_KEYS` isn't set, set it on `api` and `worker` to `k1:` followed by
   `openssl rand -base64 32`, and keep a copy in the password manager. Deploy.
2. In the API image, as for the first admin (`runbooks/first-deployment.md`), run
   `node dist/reseal-payout-accounts.js`. It reports how many it moved; a second run moves none.
3. Now rotate `BETTER_AUTH_SECRET`.

## `TICKET_SIGNING_SECRET` is the hard case

It signs every order link and code, and, until `TICKET_SIGNING_KEYS` is set, every ticket's QR code
as key `k1`. Since decision 1060 ticket keys have ids and can be rotated without touching the links:

- **To move new tickets to a new key:** set `TICKET_SIGNING_KEYS` to `k2=<new 32+ characters>,
  k1=<the current TICKET_SIGNING_SECRET>` and `TICKET_SIGNING_KEY_ID=k2` on the API and the worker,
  then release. New tickets are signed under `k2`; tickets already out still verify under `k1`.
- **To retire a key that leaked:** its live tickets must be reissued under the new key first (there
  is no bulk reissue command yet: doc 20), then remove it from the list. A retired key verifies
  nothing, at the API or on a door phone's next manifest.
- **`TICKET_SIGNING_SECRET` itself**, once no ticket key uses it, signs only links and codes:
  rotating it then breaks every emailed order link and pending code, not tickets.

If it has leaked, someone can mint a valid-looking ticket for any event. That is serious, and it
still does not mean you rotate it during an event.

1. Decide whether entry is actually at risk. A forged ticket has to be scanned at a door, and a
   genuine first scan is what admits someone — a forged code that duplicates a real one shows as a
   duplicate.
2. If you must rotate it, you are reissuing every ticket for every live event: plan the emails
   first, then rotate, then reissue, then tell door staff that old codes will be refused.
3. Afterwards, keep the new one in a password manager and nowhere else.

## Then

1. **Check what was done with it.** Stripe's logs show every API call made with a key. Neon's shows
   queries. Resend shows sent email.
2. **If it was committed to Git**, rotating is the fix — rewriting history is not, because the old
   commit may already be cloned or cached by GitHub. CI scans the full history with gitleaks on
   every push, which is how you would learn about this.
3. **If personal data was reachable**, the 72-hour ICO clock may have started. See
   [database-restore.md](database-restore.md).
4. **Write it down** in doc 20, with how it got out. That is the only part that stops it happening
   twice.
