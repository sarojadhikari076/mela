import { languageOf, storefrontPath } from '@mela/contracts';
import { getLocale } from 'next-intl/server';

/** A page of the storefront, in the language this person reads the dashboard in. */
export async function storefrontUrl(path: `/${string}`): Promise<string> {
  const language = languageOf(await getLocale());

  return `${process.env.WEB_URL ?? ''}${storefrontPath(language, path)}`;
}
