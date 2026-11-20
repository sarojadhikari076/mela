/**
 * The cookies a browser or a phone holds, by name, kept by hand so a test controls exactly which.
 * Better Auth's Expo client keeps a phone's the same way: each one by name, dropped at `Max-Age=0`,
 * and all of them sent back as one `cookie` header (decision 985).
 */
export function cookieJar() {
  const jar = new Map<string, string>();

  return {
    keep(setCookie: unknown) {
      for (const cookie of (setCookie as string[] | undefined) ?? []) {
        const [pair = '', ...attributes] = cookie.split(';');
        const name = pair.slice(0, pair.indexOf('='));

        if (attributes.some((attribute) => /max-age=0\b/i.test(attribute.trim()))) {
          jar.delete(name);
        } else {
          jar.set(name, pair);
        }
      }
    },
    forgetAccountCopies() {
      for (const name of [...jar.keys()].filter((key) => key.includes('_multi-'))) {
        jar.delete(name);
      }
    },
    hasAccountCopy: () => [...jar.keys()].some((key) => key.includes('_multi-')),
    header: () => [...jar.values()].join('; '),
  };
}
