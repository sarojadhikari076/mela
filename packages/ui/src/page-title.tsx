import { Heading } from '@heroui/react';
import type { ComponentProps } from 'react';

type TitleHeadingProps = Omit<ComponentProps<typeof Heading>, 'level'>;

/**
 * A page's title at the dashboard's density or the storefront's (decision 1064, doc 04's type
 * hierarchy): the same role at one size in an app that is worked in, and a step larger from `sm`
 * on a page that is read. The storefront's face, width and case are the Stage theme's, and its
 * weight HeroUI's semibold, so no page sets them: before, the storefront's titles were 600, 700
 * or 900 depending on which page wrote theirs.
 */
const DENSITY = {
  app: 'font-display text-2xl font-semibold tracking-tight',
  public: 'text-2xl sm:text-3xl',
} as const;

export type PageTitleProps = TitleHeadingProps & { density: keyof typeof DENSITY };

/** The `h1` of every page that isn't a hero or a listing. */
export function PageTitle({ density, className = '', ...props }: PageTitleProps) {
  return (
    <Heading className={`${DENSITY[density]} text-balance ${className}`} level={1} {...props} />
  );
}

/**
 * The storefront's two display sizes (decision 1064): `hero` for the home page and the organiser
 * pages' first screen, `page` for a listing, a city, venue or artist, and the legal pages. Both
 * start at 36px on a phone, where 48px split "currencies" across two lines.
 */
const DISPLAY = {
  hero: 'text-4xl leading-[0.95] sm:text-6xl lg:text-7xl',
  page: 'text-4xl leading-none sm:text-5xl',
} as const;

export type DisplayTitleProps = TitleHeadingProps & { size: keyof typeof DISPLAY };

/** The `h1` set as display type, at one of the storefront's two sizes. */
export function DisplayTitle({ size, className = '', ...props }: DisplayTitleProps) {
  return <Heading className={`${DISPLAY[size]} text-balance ${className}`} level={1} {...props} />;
}
