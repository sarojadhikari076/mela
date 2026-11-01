import { Body, Container, Head, Html, Preview, Section, Text } from 'react-email';
import type { CSSProperties, ReactNode } from 'react';

/** Mail clients ignore our theme, so colours are written out, and always on light. */
export const COLORS = {
  page: '#f4f4f5',
  card: '#ffffff',
  ink: '#18181b',
  muted: '#57575f',
  line: '#e4e4e7',
  accent: '#e50914',
  onAccent: '#ffffff',
};

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const CARD_PADDING = '32px';

export const text: Record<'heading' | 'body' | 'small' | 'label', CSSProperties> = {
  heading: { color: COLORS.ink, fontSize: '26px', fontWeight: 700, lineHeight: '32px', margin: 0 },
  body: { color: COLORS.ink, fontSize: '16px', lineHeight: '24px', margin: 0 },
  small: { color: COLORS.muted, fontSize: '14px', lineHeight: '20px', margin: 0 },
  label: {
    color: COLORS.muted,
    fontSize: '12px',
    fontWeight: 600,
    letterSpacing: '0.04em',
    lineHeight: '16px',
    margin: 0,
    textTransform: 'uppercase',
  },
};

export const primaryButton: CSSProperties = {
  backgroundColor: COLORS.accent,
  borderRadius: '6px',
  color: COLORS.onAccent,
  display: 'inline-block',
  fontSize: '16px',
  fontWeight: 600,
  lineHeight: '24px',
  padding: '12px 20px',
  textDecoration: 'none',
};

/** Every email's frame: the wordmark, one white card and a line saying who sent it. */
export function EmailLayout({
  preview,
  footer,
  children,
}: {
  preview: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Html lang="en-GB">
      <Head>
        <meta content="light only" name="color-scheme" />
        <meta content="light only" name="supported-color-schemes" />
      </Head>
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: COLORS.page,
          fontFamily: FONT,
          margin: 0,
          padding: '24px 12px',
        }}
      >
        <Container style={{ margin: '0 auto', maxWidth: '600px', width: '100%' }}>
          <Section style={{ padding: '0 8px 16px' }}>
            <Text
              style={{
                color: COLORS.ink,
                fontSize: '18px',
                fontWeight: 700,
                letterSpacing: '-0.01em',
                margin: 0,
              }}
            >
              TicketPulse
            </Text>
          </Section>
          <Section
            style={{
              backgroundColor: COLORS.card,
              borderRadius: '8px',
              overflow: 'hidden',
            }}
          >
            {children}
          </Section>
          <Section style={{ padding: '16px 8px 0' }}>
            <Text style={{ ...text.small, fontSize: '12px', lineHeight: '18px' }}>
              {footer ?? 'You received this because of your TicketPulse account.'}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
