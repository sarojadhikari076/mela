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
  /** A `tel:` link from `SALES_PHONE`, or null until a number is set. */
  phone: string | null;
};

/** Digits alone, as `wa.me` and `tel:` want them, or null for anything that isn't a number. */
function phoneDigits(value: string | undefined): string | null {
  const digits = (value ?? '').replace(/[\s+()-]/g, '');

  return /^\d{8,15}$/.test(digits) ? digits : null;
}

/**
 * Where "Talk to us" goes. A Nepali organiser expects WhatsApp before email, so the number comes
 * first where there is one. `SALES_WHATSAPP` is the international number, digits only or written
 * with a `+` and spaces; `wa.me` wants the digits alone.
 */
export function salesContact(env: Environment = process.env): SalesContact {
  const whatsapp = phoneDigits(env.SALES_WHATSAPP);
  const phone = phoneDigits(env.SALES_PHONE);

  return {
    // The same fallback as `LEGAL.contactEmail`, read here rather than imported, so the variables
    // come from the one `env` a test hands in.
    email: env.SALES_EMAIL || env.LEGAL_CONTACT_EMAIL || 'support@melatickets.com',
    whatsapp: whatsapp && `https://wa.me/${whatsapp}`,
    phone: phone && `tel:+${phone}`,
  };
}

/** A WhatsApp chat that opens with the visitor's first line already typed. */
export function whatsappWith(chat: string, text: string): string {
  return `${chat}?text=${encodeURIComponent(text)}`;
}
