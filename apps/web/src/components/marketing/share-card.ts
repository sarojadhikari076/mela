import { cacheLife } from 'next/cache';
import { notFound } from 'next/navigation';
import { hasLocale, type Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import en from '../../../messages/en.json';
import { routing } from '../../i18n/routing';
import { SHARE_CARD_SIZE as SIZE } from '../../lib/share-image';
import { SITE_NAME } from '../../lib/site';

import type { CardWords } from './share-card-image';

/** The organiser pages that have a card of their own, by their messages' namespace. */
type MarketingPage =
  'organisers' | 'payments' | 'boxOffice' | 'checkIn' | 'pricing' | 'palaces' | 'vendors';

/**
 * Those, and the home page, whose card is every other page's too (`siteShareImage`). Its hero
 * has a headline and a lead but no eyebrow.
 */
export type SharedPage = MarketingPage | 'home';

type ImageProps = { params: Promise<{ locale: string }> };

async function cardWords(page: SharedPage, locale: Locale): Promise<CardWords> {
  if (page === 'home') {
    const t = await getTranslations({ locale, namespace: 'home' });

    return { heading: t('title'), lead: t('lead') };
  }

  const t = await getTranslations({ locale, namespace: `marketing.${page}` });

  return { eyebrow: t('eyebrow'), heading: t('heading'), lead: t('lead') };
}

/** The card's headline in English, for its alt text. */
function englishHeading(page: SharedPage): string {
  return page === 'home' ? en.home.title : en.marketing[page].heading;
}

/**
 * The card as a PNG, cached. Drawing reads the fonts, starts HarfBuzz and loads `next/og` the
 * first time, and Cache Components builds a route ahead only if it finishes without such work,
 * so uncached, whichever card a build worker drew first was left to be drawn on request. Its words
 * change only with a deploy, so it takes Next's longest life, drawn again after 30 days.
 */
async function cardImage(page: SharedPage, locale: Locale) {
  'use cache';
  cacheLife('max');

  const [words, { drawShareCard }] = await Promise.all([
    cardWords(page, locale),
    import('./share-card-image'),
  ]);
  const card = await drawShareCard(words, locale, SIZE);

  return new Uint8Array(await card.arrayBuffer());
}

/**
 * A page's share card, as its `opengraph-image` and `twitter-image` (decision 587): words from
 * the page's own messages, so the card can't say something the page doesn't, drawn ahead for
 * each language as the page is.
 *
 * The languages are listed here because a route handler doesn't inherit the layout's, and Next
 * needs every root parameter from the route's own `generateStaticParams` to build it ahead. That
 * is also why the alt text is English on both: `generateImageMetadata` could vary it, but only by
 * asking for the language at a point where Next hasn't got one.
 *
 * Next reads `alt` and `size` through the page's own metadata, so this half loads only messages.
 * The drawing, with HarfBuzz and the fonts, is imported when a card is drawn, so a page never
 * waits on it or fails with it.
 */
export function shareCard(page: SharedPage) {
  return {
    alt: `${SITE_NAME}: ${englishHeading(page)}`,
    size: SIZE,
    contentType: 'image/png',

    generateStaticParams: () => routing.locales.map((locale) => ({ locale })),

    Image: async ({ params }: ImageProps) => {
      const { locale } = await params;

      // Any other first segment reaches here too, since the proxy leaves cards alone.
      if (!hasLocale(routing.locales, locale)) {
        notFound();
      }

      return new Response(await cardImage(page, locale), {
        headers: { 'Content-Type': 'image/png' },
      });
    },
  };
}
