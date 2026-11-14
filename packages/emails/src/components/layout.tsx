import { storefrontPath, type BrandColorId, type SocialLink } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import type { ReactNode } from 'react';
import {
  Body,
  Column,
  Container,
  Head,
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
import { CLASS, COLORS, darkModeCss, FONT_STYLESHEET, FONTS, text } from './theme.js';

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
    { word: 'security', path: '/security', isDashboard: true },
    { word: 'pricing', path: '/pricing' },
  ],
};

export type WordmarkProps = { site: EmailSite; isLarge?: boolean };

function Wordmark({ site, isLarge = false }: WordmarkProps) {
  const size = isLarge ? 28 : 20;

  return (
    <table cellPadding={0} cellSpacing={0} role="presentation">
      <tbody>
        <tr>
          <td style={{ paddingRight: '10px', verticalAlign: 'middle' }}>
            <Img
              alt=""
              height={size}
              src={`${site.webUrl}/icon-192.png`}
              style={{ borderRadius: '5px', display: 'block' }}
              width={size}
            />
          </td>
          <td style={{ verticalAlign: 'middle' }}>
            <Text
              className={isLarge ? undefined : CLASS.muted}
              style={{
                color: isLarge ? COLORS.stageInk : COLORS.muted,
                fontSize: isLarge ? '18px' : '14px',
                fontWeight: 700,
                letterSpacing: '-0.01em',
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
    <Text className={CLASS.muted} style={{ ...text.small, fontSize: '13px', marginTop: '8px' }}>
      {t('layout.findMelaOn')}{' '}
      {social.map(({ network, name, url }, index) => (
        <span key={network}>
          {index > 0 && <span style={{ color: COLORS.line, padding: '0 8px' }}>|</span>}
          <Link
            className={CLASS.muted}
            href={url}
            style={{ color: COLORS.muted, textDecoration: 'underline' }}
          >
            {name}
          </Link>
        </span>
      ))}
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
 * Every email's frame: the dark Stage header with the red rule, an optional dark hero that runs
 * on from it, one card, and a footer that says who sent it and why. The page stays light, because
 * most clients ignore dark mode, and those that honour it get the classes in `theme.ts`.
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
  const links = FOOTER_LINKS[audience];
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
    <Html dir="ltr" lang={LANGUAGE_LOCALES[language]}>
      <Head>
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <meta content="light dark" name="color-scheme" />
        <meta content="light dark" name="supported-color-schemes" />
        <meta content="telephone=no, date=no, address=no, email=no" name="format-detection" />
        <link href={FONT_STYLESHEET} rel="stylesheet" />
        <style>{darkModeCss(accent)}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body
        className={CLASS.page}
        style={{
          backgroundColor: COLORS.page,
          fontFamily: FONTS.body,
          margin: 0,
          padding: '24px 12px 40px',
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <Container style={{ margin: '0 auto', maxWidth: '600px', width: '100%' }}>
          {/*
            The header, the hero and the card are one sheet. On the light page the grey behind it
            is enough to say so; on a dark page everything is near-black, so the sheet gets a
            hairline edge and a background a step above the page instead (doc 04).
          */}
          <Section
            className={CLASS.frame}
            style={{ border: '1px solid transparent', borderRadius: '10px' }}
          >
            <Section
              className={CLASS.header}
              style={{
                backgroundColor: COLORS.stage,
                borderBottom: `3px solid ${accent}`,
                borderRadius: '10px 10px 0 0',
              }}
            >
              <Row>
                <Column className="ml-pad" style={{ padding: '20px 32px' }}>
                  <Link href={site.webUrl} style={{ textDecoration: 'none' }}>
                    <Wordmark isLarge site={site} />
                  </Link>
                </Column>
                {label && (
                  <Column
                    align="right"
                    className="ml-pad"
                    style={{ padding: '20px 32px', verticalAlign: 'middle' }}
                  >
                    <Text
                      style={{
                        ...text.label,
                        color: COLORS.stageMuted,
                        fontFamily: FONTS.mono,
                        letterSpacing: '0.06em',
                        textAlign: 'right',
                      }}
                    >
                      {label}
                    </Text>
                  </Column>
                )}
              </Row>
            </Section>

            <BrandProvider brand={brand}>{hero}</BrandProvider>

            <Section
              className={CLASS.card}
              style={{ backgroundColor: COLORS.card, borderRadius: '0 0 10px 10px' }}
            >
              <BrandProvider brand={brand}>{children}</BrandProvider>
            </Section>
          </Section>

          <Section style={{ padding: '28px 32px 0' }} className="ml-pad">
            <Wordmark site={site} />
            <Text
              className={CLASS.muted}
              style={{ ...text.small, fontSize: '13px', marginTop: '12px' }}
            >
              {footer}
            </Text>
            <Text
              className={CLASS.muted}
              style={{ ...text.small, fontSize: '13px', marginTop: '16px' }}
            >
              {links.map((link, index) => (
                <span key={link.word}>
                  {index > 0 && <span style={{ color: COLORS.line, padding: '0 8px' }}>|</span>}
                  <Link
                    className={CLASS.muted}
                    href={hrefOf(link)}
                    style={{ color: COLORS.muted, textDecoration: 'underline' }}
                  >
                    {t(`layout.${link.word}`)}
                  </Link>
                </span>
              ))}
            </Text>
            <MelaElsewhere social={site.social} />
            <Text
              className={CLASS.muted}
              style={{ ...text.small, fontSize: '12px', lineHeight: '18px', marginTop: '16px' }}
            >
              {t('layout.service')}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
