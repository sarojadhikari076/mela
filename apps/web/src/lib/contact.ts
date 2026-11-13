/**
 * Mela's own pages on social networks, and how an organiser reaches a person. Each comes from the
 * environment and is shown only once it is set (decision 584), as `LEGAL` does for the trading
 * entity: the accounts do not exist yet, and a link to nowhere is worse than no link.
 */
const NETWORKS = [
  { network: 'facebook', name: 'Facebook', variable: 'SOCIAL_FACEBOOK' },
  { network: 'instagram', name: 'Instagram', variable: 'SOCIAL_INSTAGRAM' },
  { network: 'tiktok', name: 'TikTok', variable: 'SOCIAL_TIKTOK' },
  { network: 'youtube', name: 'YouTube', variable: 'SOCIAL_YOUTUBE' },
  { network: 'x', name: 'X', variable: 'SOCIAL_X' },
  { network: 'linkedin', name: 'LinkedIn', variable: 'SOCIAL_LINKEDIN' },
] as const;

export type SocialLink = {
  network: (typeof NETWORKS)[number]['network'];
  name: string;
  url: string;
};

type Environment = Readonly<Record<string, string | undefined>>;

/** Only an `https` address, so a typo in a variable can't become a broken or unsafe link. */
function httpsUrl(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The networks Mela is on, in a fixed order, for the footer and the site's `sameAs`. */
export function socialLinks(env: Environment = process.env): SocialLink[] {
  return NETWORKS.flatMap(({ network, name, variable }) => {
    const url = httpsUrl(env[variable]);

    return url ? [{ network, name, url }] : [];
  });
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
