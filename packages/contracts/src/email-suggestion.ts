/** The addresses buyers mistype most, in the UK. */
const COMMON_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'hotmail.co.uk',
  'outlook.com',
  'live.com',
  'live.co.uk',
  'yahoo.com',
  'yahoo.co.uk',
  'icloud.com',
  'me.com',
  'aol.com',
  'btinternet.com',
  'sky.com',
  'protonmail.com',
];

/**
 * Real providers that sit within two edits of a name above, so they would be "corrected" into
 * somebody else's mailbox: `mac.com` is two from `me.com`, `msn.com` and `mail.com` are near
 * `live.com` and `aol.com`, and `gmx.com` is near `gmail.com`. A listed address is left alone, as
 * the common ones are. A wrong "correction" costs a buyer their tickets, so this list errs long.
 */
const OTHER_REAL_DOMAINS = [
  'gmx.com',
  'gmx.net',
  'gmx.co.uk',
  'gmx.de',
  'mail.com',
  'msn.com',
  'mac.com',
  'ymail.com',
  'rocketmail.com',
  'proton.me',
  'pm.me',
  'zoho.com',
  'fastmail.com',
  'hey.com',
  'tutanota.com',
  'mail.ru',
  'yandex.com',
  'qq.com',
  '163.com',
  'naver.com',
  'att.net',
  'comcast.net',
  'verizon.net',
  'ntlworld.com',
  'virginmedia.com',
  'talktalk.net',
  'blueyonder.co.uk',
  'outlook.co.uk',
  'hotmail.it',
  'hotmail.fr',
  'hotmail.de',
  'live.com.au',
  'bigpond.com',
  'optusnet.com.au',
  'xtra.co.nz',
  'telus.net',
];

const MAX_TYPOS = 2;

/** How many single-letter edits turn one word into the other. */
function distance(first: string, second: string): number {
  let previous = Array.from({ length: second.length + 1 }, (_, index) => index);

  for (let row = 1; row <= first.length; row += 1) {
    const current = [row];

    for (let column = 1; column <= second.length; column += 1) {
      const cost = first[row - 1] === second[column - 1] ? 0 : 1;

      current[column] = Math.min(
        (previous[column] ?? 0) + 1,
        (current[column - 1] ?? 0) + 1,
        (previous[column - 1] ?? 0) + cost,
      );
    }

    previous = current;
  }

  return previous[second.length] ?? 0;
}

/**
 * A likely correction for a mistyped address, or null. Tickets go to this address, so a slip here
 * costs a buyer their tickets. It only suggests, because a rare domain can be real.
 */
export function suggestEmail(email: string): string | null {
  const [name, domain, ...rest] = email.trim().toLowerCase().split('@');

  if (
    !name ||
    !domain ||
    rest.length > 0 ||
    COMMON_DOMAINS.includes(domain) ||
    OTHER_REAL_DOMAINS.includes(domain)
  ) {
    return null;
  }

  const closest = COMMON_DOMAINS.map((known) => ({
    known,
    typos: distance(domain, known),
  })).toSorted((first, second) => first.typos - second.typos)[0];

  return closest && closest.typos <= MAX_TYPOS ? `${name}@${closest.known}` : null;
}
