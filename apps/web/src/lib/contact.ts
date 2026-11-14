import { socialLinksFrom, type SocialLink } from '@mela/contracts';

/**
 * How an organiser reaches a person, and Mela's own pages on social networks. Each comes from the
 * environment and is shown only once it is set (decision 584), as `LEGAL` does for the trading
 * entity: a link to nowhere is worse than no link. The networks and what counts as an address
 * live in `@mela/contracts`, because every email's footer shows the same accounts (decision 650).
 */
type Environment = Readonly<Record<string, string | undefined>>;

/** The networks Mela is on, in a fixed order, for the footer and the site's `sameAs`. */
export function socialLinks(env: Environment = process.env): SocialLink[] {
  return socialLinksFrom(env);
}

export type SalesContact = {
  email: string;
  /** A `wa.me` chat link, or null until a number is set. */
  whatsapp: string | null;
};

/**
 * Where "Talk to us" goes. A Nepali organiser expects WhatsApp before email, so the number comes
 * first where there is one. `SALES_WHATSAPP` is the international number, digits only or written
 * with a `+` and spaces; `wa.me` wants the digits alone.
 */
export function salesContact(env: Environment = process.env): SalesContact {
  const digits = (env.SALES_WHATSAPP ?? '').replace(/[\s+()-]/g, '');

  return {
    // The same fallback as `LEGAL.contactEmail`, read here rather than imported, so the variables
    // come from the one `env` a test hands in.
    email: env.SALES_EMAIL || env.LEGAL_CONTACT_EMAIL || 'support@melatickets.com',
    whatsapp: /^\d{8,15}$/.test(digits) ? `https://wa.me/${digits}` : null,
  };
}
