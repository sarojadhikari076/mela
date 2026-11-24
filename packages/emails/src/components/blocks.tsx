import type { CSSProperties, ReactNode } from 'react';
import { Column, Heading as EmailHeading, Hr, Row, Section, Text } from 'react-email';

import { useLanguage } from '../i18n.js';

import { useAccent } from './brand.js';
import { CLASS, COLORS, FONTS, labelIn, LAYOUT, text, TONES, type Tone } from './theme.js';

export type BlockProps = {
  isFirst?: boolean;
  isLast?: boolean;
  children: ReactNode;
};

/**
 * A run of the column, at the gutter. `isFirst` leaves room under the header, and `isLast` under
 * the email before the footer's hairline.
 */
export function Block({ isFirst = false, isLast = false, children }: BlockProps) {
  return (
    <Section
      style={{
        padding: `${isFirst ? '40px' : '0'} ${LAYOUT.gutter} ${isLast ? LAYOUT.section : '0'}`,
      }}
    >
      {children}
    </Section>
  );
}

export type EyebrowProps = {
  children: ReactNode;
  color?: string;
};

/** A small line in the brand colour over a heading, saying what kind of email this is. */
export function Eyebrow({ children, color }: EyebrowProps) {
  const accent = useAccent();
  const label = labelIn(useLanguage());

  return (
    <Text
      className={eyebrowClass(color)}
      style={{ ...label, color: color ?? accent, marginBottom: '10px' }}
    >
      {children}
    </Text>
  );
}

/** Which dark-mode rule re-tints this eyebrow, so no colour stays at its light-page contrast. */
function eyebrowClass(color: string | undefined): string | undefined {
  if (color === undefined) {
    return CLASS.accent;
  }

  return {
    [COLORS.accent]: CLASS.accent,
    [COLORS.danger]: CLASS.danger,
    [COLORS.muted]: CLASS.muted,
  }[color];
}

export type HeadingProps = {
  children: ReactNode;
  /** `h2` under an event's hero, where the event's name is the `h1`. */
  as?: 'h1' | 'h2';
};

/** The email's headline, in sentence case. A real heading, so a screen reader can jump to it. */
export function Heading({ children, as = 'h1' }: HeadingProps) {
  return (
    <EmailHeading as={as} className={`${CLASS.ink} ${CLASS.heading}`} style={text.heading}>
      {children}
    </EmailHeading>
  );
}

export type ParagraphProps = {
  children: ReactNode;
  isMuted?: boolean;
  style?: CSSProperties;
};

export function Paragraph({ children, isMuted = false, style }: ParagraphProps) {
  return (
    <Text
      className={isMuted ? CLASS.muted : CLASS.ink}
      style={{ ...(isMuted ? text.small : text.body), marginTop: '14px', ...style }}
    >
      {children}
    </Text>
  );
}

export type SectionTitleProps = { children: ReactNode; detail?: ReactNode };

/** A part of the email's title, such as "Your 2 tickets", with a line under it if it needs one. */
export function SectionTitle({ children, detail }: SectionTitleProps) {
  return (
    <>
      <EmailHeading as="h2" className={CLASS.ink} style={text.title}>
        {children}
      </EmailHeading>
      {detail && (
        <Text className={CLASS.muted} style={{ ...text.small, marginTop: '4px' }}>
          {detail}
        </Text>
      )}
    </>
  );
}

export type DividerProps = { spacing?: string };

/** The hairline between two parts of an email, with the same space either side. */
export function Divider({ spacing = LAYOUT.section }: DividerProps) {
  return (
    <Hr
      className={CLASS.rule}
      style={{ borderColor: COLORS.line, borderTopWidth: '1px', margin: `${spacing} 0` }}
    />
  );
}

export type CalloutProps = {
  tone?: Tone;
  title?: ReactNode;
  children: ReactNode;
};

/**
 * A note to read before acting, on a tint of its tone. The one kind of panel an email's words sit
 * in, so it stands out from the page rather than from a box around it.
 */
export function Callout({ tone = 'neutral', title, children }: CalloutProps) {
  return (
    <Section
      className={CLASS.tone(tone)}
      style={{
        backgroundColor: TONES[tone].light,
        borderRadius: LAYOUT.radius,
        marginTop: '24px',
        padding: '16px 20px',
      }}
    >
      {title && (
        <Text className={CLASS.ink} style={{ ...text.body, fontWeight: 700, lineHeight: '24px' }}>
          {title}
        </Text>
      )}
      <Text
        className={CLASS.ink}
        style={{ ...text.body, fontSize: '15px', lineHeight: '24px', marginTop: title ? '4px' : 0 }}
      >
        {children}
      </Text>
    </Section>
  );
}

export type DetailRow = { label: string; value: ReactNode };

export type DetailsProps = { rows: readonly DetailRow[] };

/**
 * Facts like a role or a time: a label and its value under a hairline each, set on the column's
 * own edge rather than inside a box, so whatever follows draws the closing line or needs none. Side by side on a desktop, and the label over its value on a
 * phone, so a long value never wraps in a narrow column.
 */
export function Details({ rows }: DetailsProps) {
  return (
    <Section style={{ marginTop: '24px' }}>
      {rows.map(({ label, value }) => (
        <Row key={label} className={CLASS.rule} style={{ borderTop: `1px solid ${COLORS.line}` }}>
          <Column
            className={CLASS.factLabel}
            style={{ padding: '14px 16px 14px 0', verticalAlign: 'top', width: '34%' }}
          >
            <Text className={CLASS.muted} style={text.small}>
              {label}
            </Text>
          </Column>
          <Column className={CLASS.factValue} style={{ padding: '14px 0', verticalAlign: 'top' }}>
            <Text
              className={CLASS.ink}
              style={{ ...text.small, color: COLORS.ink, fontSize: '15px', fontWeight: 500 }}
            >
              {value}
            </Text>
          </Column>
        </Row>
      ))}
    </Section>
  );
}

export type StepsProps = { steps: readonly { title: string; detail: ReactNode }[] };

/** Numbered steps, for what to do next. Numbers are text, so they read without images. */
export function Steps({ steps }: StepsProps) {
  return (
    <Section style={{ marginTop: '8px' }}>
      {steps.map(({ title, detail }, index) => (
        <Row key={title} style={{ marginTop: '20px' }}>
          <Column style={{ verticalAlign: 'top', width: '44px' }}>
            <Text
              className={`${CLASS.panel} ${CLASS.ink}`}
              style={{
                backgroundColor: COLORS.panel,
                borderRadius: '50%',
                color: COLORS.ink,
                fontSize: '14px',
                fontWeight: 700,
                height: '28px',
                lineHeight: '28px',
                margin: 0,
                textAlign: 'center',
                width: '28px',
              }}
            >
              {index + 1}
            </Text>
          </Column>
          <Column style={{ verticalAlign: 'top' }}>
            <Text
              className={CLASS.ink}
              style={{ ...text.body, fontWeight: 700, lineHeight: '28px' }}
            >
              {title}
            </Text>
            <Text className={CLASS.muted} style={{ ...text.small, marginTop: '2px' }}>
              {detail}
            </Text>
          </Column>
        </Row>
      ))}
    </Section>
  );
}

export type CodeBoxProps = { code: string; caption: ReactNode };

/** A one-time code, large and spaced so it reads at a glance, and selectable as text. */
export function CodeBox({ code, caption }: CodeBoxProps) {
  return (
    <Section
      className={CLASS.panel}
      style={{
        backgroundColor: COLORS.panel,
        borderRadius: LAYOUT.radius,
        marginTop: '28px',
        padding: '28px 16px 24px',
        textAlign: 'center',
      }}
    >
      <Text
        className={CLASS.ink}
        style={{
          color: COLORS.ink,
          fontFamily: FONTS.mono,
          fontSize: '34px',
          fontWeight: 700,
          letterSpacing: '0.24em',
          lineHeight: '40px',
          margin: 0,
          paddingLeft: '0.24em',
        }}
      >
        {code}
      </Text>
      <Text className={CLASS.muted} style={{ ...text.small, marginTop: '10px' }}>
        {caption}
      </Text>
    </Section>
  );
}
