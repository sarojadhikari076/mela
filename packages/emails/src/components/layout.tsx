import { storefrontPath, type BrandColorId, type SocialLink } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { Fragment, type ReactNode } from 'react';
import {
  Body,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from 'react-email';

import { useLanguage, useWords } from '../i18n.js';

import { accentOf, BrandProvider } from './brand.js';
import { CLASS, COLORS, darkModeCss, FONTS, LAYOUT, phoneCss, text } from './theme.js';

/**
 * Where the email's own links and images point, and Mela's own social accounts, from the API's
 * environment. `social` is empty until an account is set (decisions 584 and 650).
 */
export type EmailSite = {
  webUrl: string;
  dashboardUrl: string;
  social: readonly SocialLink[];
};

/**
 * Who it's for decides the footer's links: buyers find their tickets, and the people running
 * events reach the dashboard.
 */
export type EmailAudience = 'buyer' | 'organiser';

type FooterLink = {
  word: 'findTickets' | 'whatsOn' | 'sell' | 'dashboard' | 'security' | 'pricing';
  path: `/${string}`;
  isDashboard?: true;
};

const FOOTER_LINKS: Record<EmailAudience, FooterLink[]> = {
  buyer: [
    { word: 'findTickets', path: '/find-tickets' },
    { word: 'whatsOn', path: '/' },
    { word: 'sell', path: '/organisers' },
  ],
  organiser: [
    { word: 'dashboard', path: '/', isDashboard: true },
    { word: 'security', path: '/account/security', isDashboard: true },
    { word: 'pricing', path: '/pricing' },
  ],
};

export type WordmarkProps = { site: EmailSite; isSmall?: boolean };

/** The mark and the name. The mark is a picture, so the name beside it is words. */
function Wordmark({ site, isSmall = false }: WordmarkProps) {
  const size = isSmall ? 20 : 28;

  return (
    <table cellPadding={0} cellSpacing={0} role="presentation">
      <tbody>
        <tr>
          <td style={{ paddingRight: isSmall ? '8px' : '10px', verticalAlign: 'middle' }}>
            <Img
              alt=""
              height={size}
              src={`${site.webUrl}/icon-192.png`}
              style={{ borderRadius: isSmall ? '5px' : '7px', display: 'block' }}
              width={size}
            />
          </td>
          <td style={{ verticalAlign: 'middle' }}>
            <Text
              className={isSmall ? CLASS.muted : CLASS.ink}
              style={{
                color: isSmall ? COLORS.muted : COLORS.ink,
                fontSize: isSmall ? '14px' : '19px',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                lineHeight: `${String(size)}px`,
                margin: 0,
              }}
            >
              Mela
            </Text>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export type InlineLinksProps = { links: readonly { key: string; href: string; label: string }[] };

/** Links in a line, with a middle dot between them that a screen reader skips. */
function InlineLinks({ links }: InlineLinksProps) {
  return links.map(({ key, href, label }, index) => (
    <Fragment key={key}>
      {index > 0 && (
        <span aria-hidden="true" style={{ padding: '0 6px' }}>
          ·
        </span>
      )}
      <Link
        className={CLASS.muted}
        href={href}
        style={{ color: COLORS.muted, textDecoration: 'underline' }}
      >
        {label}
      </Link>
    </Fragment>
  ));
}

/**
 * Mela's own accounts, as plain words and not icons: a picture is blocked until the reader allows
 * it, and a row of logos is what marks an email as marketing. A buyer can also check here that
 * Mela is real (decision 650). Nothing at all until an account is set.
 */
type MelaElsewhereProps = { social: EmailSite['social'] };

function MelaElsewhere({ social }: MelaElsewhereProps) {
  const t = useWords();

  if (social.length === 0) {
    return null;
  }

  return (
    <Text className={CLASS.muted} style={{ ...text.fine, marginTop: '6px' }}>
      {t('layout.findMelaOn')}{' '}
      <InlineLinks
        links={social.map(({ network, name, url }) => ({ key: network, href: url, label: name }))}
      />
    </Text>
  );
}

export type EmailLayoutProps = {
  /** The line inbox lists show after the subject. */
  preview: string;
  site: EmailSite;
  audience: EmailAudience;
  /** Shown at the header's right, such as an order code. */
  label?: string;
  hero?: ReactNode;
  /** Why this person got it, and who to ask. */
  footer: ReactNode;
  /** The organiser's colour. Left out by Mela's own emails, which stay red. */
  brand?: BrandColorId;
  children: ReactNode;
};

/**
 * Every email's frame: one light page and one column, with the mark at the top, an optional
 * hero, the email itself, and a footer that says who sent it and why (decision 1086). Nothing
 * is a card on a page: parts are told apart by space and hairlines, so on a phone the words get
 * the screen's whole width, and a client that inverts colours turns it into one dark page.
 */
export function EmailLayout({
  preview,
  site,
  audience,
  label,
  hero,
  footer,
  brand,
  children,
}: EmailLayoutProps) {
  const language = useLanguage();
  const t = useWords();
  const locale = LANGUAGE_LOCALES[language];
  const accent = accentOf(brand);

  /** The dashboard's own, or the storefront's in the email's language (decision 440). */
  function hrefOf({ path, isDashboard }: FooterLink) {
    if (isDashboard) {
      return `${site.dashboardUrl}${path === '/' ? '' : path}`;
    }

    const localised = storefrontPath(language, path);

    return `${site.webUrl}${localised === '/' ? '' : localised}`;
  }

  return (
    <Html dir="ltr" lang={locale}>
      <Head>
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <meta content="light dark" name="color-scheme" />
        <meta content="light dark" name="supported-color-schemes" />
        <meta content="telephone=no, date=no, address=no, email=no" name="format-detection" />
        <style>{phoneCss}</style>
        <style>{darkModeCss(accent)}</style>
      </Head>
      <Preview>{preview}</Preview>
      {/* Some clients drop `lang` from <html>, so the body says it again (WCAG 3.1.1). */}
      <Body
        className={CLASS.page}
        dir="ltr"
        lang={locale}
        style={{
          backgroundColor: COLORS.page,
          color: COLORS.ink,
          fontFamily: FONTS.body,
          margin: 0,
          padding: 0,
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <Container
          style={{ margin: '0 auto', maxWidth: `${String(LAYOUT.width)}px`, width: '100%' }}
        >
          <Section style={{ padding: `32px ${LAYOUT.gutter} 0` }}>
            <Row>
              <Column style={{ verticalAlign: 'middle' }}>
                <Link href={site.webUrl} style={{ textDecoration: 'none' }}>
                  <Wordmark site={site} />
                </Link>
              </Column>
              {label && (
                <Column align="right" style={{ verticalAlign: 'middle' }}>
                  <Text
                    className={CLASS.muted}
                    style={{
                      ...text.label,
                      fontFamily: FONTS.mono,
                      fontWeight: 500,
                      letterSpacing: '0.04em',
                      textAlign: 'right',
                    }}
                  >
                    {label}
                  </Text>
                </Column>
              )}
            </Row>
          </Section>

          <BrandProvider brand={brand}>
            {hero}
            {children}
          </BrandProvider>

          <Section style={{ padding: `0 ${LAYOUT.gutter} 48px` }}>
            <Hr
              className={CLASS.rule}
              style={{ borderColor: COLORS.line, borderTopWidth: '1px', margin: '0 0 28px' }}
            />
            <Wordmark isSmall site={site} />
            <Text className={CLASS.muted} style={{ ...text.fine, marginTop: '12px' }}>
              {footer}
            </Text>
            <Text className={CLASS.muted} style={{ ...text.fine, marginTop: '14px' }}>
              <InlineLinks
                links={FOOTER_LINKS[audience].map((link) => ({
                  key: link.word,
                  href: hrefOf(link),
                  label: t(`layout.${link.word}`),
                }))}
              />
            </Text>
            <MelaElsewhere social={site.social} />
            <Text
              className={CLASS.muted}
              style={{ ...text.fine, fontSize: '12px', lineHeight: '18px', marginTop: '14px' }}
            >
              {t('layout.service')}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
