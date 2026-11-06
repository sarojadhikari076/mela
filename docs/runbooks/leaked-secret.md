# A secret got out

**You are here if:** a key, token or password has been committed, pasted, screenshotted, or sent
somewhere it should not have been.

## Rotate first. Work out the damage second.

| Secret | Rotate where | Blast radius |
|---|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys. Roll it, then set the new one | Whoever has it can take payments and move money. **Roll it immediately** |
| `STRIPE_WEBHOOK_SECRET`, `STRIPE_ACCOUNT_WEBHOOK_SECRET` | Each endpoint in Stripe | Whoever has it can forge a payment event: a fake "paid" becomes real tickets |
| `BETTER_AUTH_SECRET` | Generate with `openssl rand -base64 32` | Signs sessions and encrypts reset tokens. Rotating signs everyone out, which is the right price |
| `DATABASE_URL` password | Neon → roles | Everything. Rotate, then check Neon's query history for what was read |
| `RESEND_API_KEY` | Resend → API keys | Whoever has it can send email as you, which is a phishing engine aimed at your buyers |
| `STORAGE_SECRET_ACCESS_KEY` | Cloudflare R2 → API tokens | Can read the private uploads bucket and write the public one |
| `TICKET_SIGNING_SECRET` | **Do not rotate** | See below |
| A person's password | They reset it from Security, which signs out every other device | Their account, and anything their role can reach |

## `TICKET_SIGNING_SECRET` is the hard case

It signs every ticket's QR code and every order link. Rotating it voids every ticket ever issued.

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
