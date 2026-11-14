/**
 * Mela's own accounts on social networks, read from the environment and shown only once set
 * (decision 584): the storefront's footer and search data, and every email's footer (decision
 * 650). One list, so the two hosts can't disagree about which networks exist or what counts as an
 * address.
 */
const NETWORKS = [
  { network: 'facebook', name: 'Facebook', variable: 'SOCIAL_FACEBOOK' },
  { network: 'instagram', name: 'Instagram', variable: 'SOCIAL_INSTAGRAM' },
  { network: 'tiktok', name: 'TikTok', variable: 'SOCIAL_TIKTOK' },
  { network: 'youtube', name: 'YouTube', variable: 'SOCIAL_YOUTUBE' },
  { network: 'x', name: 'X', variable: 'SOCIAL_X' },
  { network: 'linkedin', name: 'LinkedIn', variable: 'SOCIAL_LINKEDIN' },
] as const;

/** The environment variables that hold the accounts, for a host that reads them one by one. */
export const SOCIAL_VARIABLES = NETWORKS.map(({ variable }) => variable);

export type SocialLink = {
  network: (typeof NETWORKS)[number]['network'];
  name: string;
  url: string;
};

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

/** The networks Mela is on, in a fixed order, from whichever variables are set. */
export function socialLinksFrom(
  env: Readonly<Partial<Record<string, string | undefined>>>,
): SocialLink[] {
  return NETWORKS.flatMap(({ network, name, variable }) => {
    const url = httpsUrl(env[variable]);

    return url ? [{ network, name, url }] : [];
  });
}
