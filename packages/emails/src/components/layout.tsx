import type { BrandColorId } from '@ticketpulse/contracts';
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

import { accentOf, BrandProvider } from './brand.js';
import { CLASS, COLORS, DARK_MODE_CSS, FONT_STYLESHEET, FONTS, text } from './theme.js';

/** Where the email's own links and images point, from the API's environment. */
export type EmailSite = { webUrl: string; dashboardUrl: string };

/**
 * Who it's for decides the footer's links: buyers find their tickets, and the people running
 * events reach the dashboard.
 */
export type EmailAudience = 'buyer' | 'organiser';

const FOOTER_LINKS: Record<EmailAudience, { label: string; path: string; isDashboard?: true }[]> = {
  buyer: [
    { label: 'Find my tickets', path: '/find-tickets' },
    { label: 'What’s on', path: '/' },
    { label: 'Sell tickets with TicketPulse', path: '/organisers' },
  ],
  organiser: [
    { label: 'Dashboard', path: '/', isDashboard: true },
    { label: 'Security', path: '/security', isDashboard: true },
    { label: 'Pricing', path: '/pricing' },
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
              style={{
                color: isLarge ? COLORS.stageInk : COLORS.muted,
                fontSize: isLarge ? '18px' : '14px',
                fontWeight: 700,
                letterSpacing: '-0.01em',
                lineHeight: `${String(size)}px`,
                margin: 0,
              }}
            >
              TicketPulse
            </Text>
          </td>
        </tr>
      </tbody>
    </table>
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
  /** The organiser's colour. Left out by TicketPulse's own emails, which stay red. */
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
  const links = FOOTER_LINKS[audience];
  const accent = accentOf(brand);

  return (
    <Html dir="ltr" lang="en-GB">
      <Head>
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <meta content="light dark" name="color-scheme" />
        <meta content="light dark" name="supported-color-schemes" />
        <meta content="telephone=no, date=no, address=no, email=no" name="format-detection" />
        <link href={FONT_STYLESHEET} rel="stylesheet" />
        <style>{DARK_MODE_CSS}</style>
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
                <Column className="tp-pad" style={{ padding: '20px 32px' }}>
                  <Link href={site.webUrl} style={{ textDecoration: 'none' }}>
                    <Wordmark isLarge site={site} />
                  </Link>
                </Column>
                {label && (
                  <Column
                    align="right"
                    className="tp-pad"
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

          <Section style={{ padding: '28px 32px 0' }} className="tp-pad">
            <Wordmark site={site} />
            <Text
              className={CLASS.muted}
              style={{ ...text.small, fontSize: '13px', marginTop: '12px' }}
            >
              {footer}
            </Text>
            <Text style={{ ...text.small, fontSize: '13px', marginTop: '16px' }}>
              {links.map(({ label: linkLabel, path, isDashboard }, index) => (
                <span key={path + linkLabel}>
                  {index > 0 && <span style={{ color: COLORS.line, padding: '0 8px' }}>|</span>}
                  <Link
                    className={CLASS.muted}
                    href={`${isDashboard ? site.dashboardUrl : site.webUrl}${path === '/' ? '' : path}`}
                    style={{ color: COLORS.muted, textDecoration: 'underline' }}
                  >
                    {linkLabel}
                  </Link>
                </span>
              ))}
            </Text>
            <Text
              className={CLASS.muted}
              style={{ ...text.small, fontSize: '12px', lineHeight: '18px', marginTop: '16px' }}
            >
              A service email from TicketPulse, about something you did or that affects you. It
              carries no marketing, so there’s nothing to unsubscribe from.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
