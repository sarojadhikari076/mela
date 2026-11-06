import type { CSSProperties, ReactNode } from 'react';
import { Button as EmailButton, Column, Hr, Link, Row, Section, Text } from 'react-email';

import { useAccent } from './brand.js';
import { CARD_PADDING, CLASS, COLORS, FONTS, text } from './theme.js';

export type BlockProps = {
  isFirst?: boolean;
  isLast?: boolean;
  children: ReactNode;
};

/** A run of the card, padded at the sides. `isFirst` and `isLast` pad the top and bottom too. */
export function Block({ isFirst = false, isLast = false, children }: BlockProps) {
  return (
    <Section
      className="tp-pad"
      style={{
        padding: `${isFirst ? CARD_PADDING : '0'} ${CARD_PADDING} ${isLast ? CARD_PADDING : '0'}`,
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

  return (
    <Text style={{ ...text.label, color: color ?? accent, marginBottom: '10px' }}>{children}</Text>
  );
}

export type HeadingProps = { children: ReactNode };

export function Heading({ children }: HeadingProps) {
  return (
    <Text className={CLASS.ink} style={text.heading}>
      {children}
    </Text>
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
      style={{ ...(isMuted ? text.small : text.body), marginTop: '12px', ...style }}
    >
      {children}
    </Text>
  );
}

export type SectionTitleProps = { children: ReactNode; detail?: ReactNode };

export function SectionTitle({ children, detail }: SectionTitleProps) {
  return (
    <>
      <Text className={CLASS.ink} style={text.title}>
        {children}
      </Text>
      {detail && (
        <Text className={CLASS.muted} style={{ ...text.small, marginTop: '2px' }}>
          {detail}
        </Text>
      )}
    </>
  );
}

export type DividerProps = { spacing?: string };

export function Divider({ spacing = '28px' }: DividerProps) {
  return (
    <Hr
      className={CLASS.rule}
      style={{ borderColor: COLORS.line, borderTopWidth: '1px', margin: `${spacing} 0` }}
    />
  );
}

export type ButtonProps = {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
};

/** One primary action per email, as on every screen (doc 04). 48px tall, for a thumb. */
export function Button({ href, children, variant = 'primary' }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const accent = useAccent();

  return (
    <EmailButton
      className={isPrimary ? undefined : CLASS.secondary}
      href={href}
      style={{
        backgroundColor: isPrimary ? accent : 'transparent',
        border: `1px solid ${isPrimary ? accent : COLORS.ink}`,
        borderRadius: '6px',
        color: isPrimary ? COLORS.onAccent : COLORS.ink,
        display: 'inline-block',
        fontFamily: FONTS.body,
        fontSize: '16px',
        fontWeight: 700,
        lineHeight: '22px',
        padding: '13px 22px',
        textAlign: 'center',
        textDecoration: 'none',
      }}
    >
      {children}
    </EmailButton>
  );
}

export type ActionsProps = { children: ReactNode };

export function Actions({ children }: ActionsProps) {
  return <Section style={{ marginTop: '24px' }}>{children}</Section>;
}

export type FallbackLinkProps = {
  href: string;
  label?: string;
};

/** A plain link for the line under a button, for a client that hides buttons. */
export function FallbackLink({ href, label = 'Or open this link' }: FallbackLinkProps) {
  return (
    <Text className={CLASS.muted} style={{ ...text.small, fontSize: '13px', marginTop: '16px' }}>
      {label}:{' '}
      <Link
        href={href}
        style={{ color: COLORS.muted, textDecoration: 'underline', wordBreak: 'break-all' }}
      >
        {href}
      </Link>
    </Text>
  );
}

export type TextLinkProps = { href: string; children: ReactNode };

export function TextLink({ href, children }: TextLinkProps) {
  return (
    <Link
      className={CLASS.ink}
      href={href}
      style={{ color: COLORS.ink, textDecoration: 'underline' }}
    >
      {children}
    </Link>
  );
}

const TONES = {
  neutral: COLORS.ink,
  success: COLORS.success,
  warning: COLORS.warning,
  danger: COLORS.danger,
};

export type CalloutProps = {
  tone?: keyof typeof TONES;
  title?: ReactNode;
  children: ReactNode;
};

/** A panel with a coloured edge. Red is the action colour, so a warning is amber, not red. */
export function Callout({ tone = 'neutral', title, children }: CalloutProps) {
  return (
    <Section
      className={CLASS.panel}
      style={{
        backgroundColor: COLORS.panel,
        borderLeft: `3px solid ${TONES[tone]}`,
        borderRadius: '6px',
        marginTop: '20px',
        padding: '14px 18px',
      }}
    >
      {title && (
        <Text className={CLASS.ink} style={{ ...text.body, fontSize: '15px', fontWeight: 700 }}>
          {title}
        </Text>
      )}
      <Text
        className={CLASS.ink}
        style={{ ...text.body, fontSize: '15px', lineHeight: '22px', marginTop: title ? '4px' : 0 }}
      >
        {children}
      </Text>
    </Section>
  );
}

export type DetailRow = { label: string; value: ReactNode };

export type DetailsProps = { rows: readonly DetailRow[] };

/** Labels and values side by side, for facts like a role or a time. */
export function Details({ rows }: DetailsProps) {
  return (
    <Section
      className={CLASS.rule}
      style={{ border: `1px solid ${COLORS.line}`, borderRadius: '8px', marginTop: '20px' }}
    >
      {rows.map(({ label, value }, index) => (
        <Row
          key={label}
          className={CLASS.rule}
          style={index > 0 ? { borderTop: `1px solid ${COLORS.line}` } : {}}
        >
          <Column style={{ padding: '12px 16px', verticalAlign: 'top', width: '38%' }}>
            <Text className={CLASS.muted} style={{ ...text.small }}>
              {label}
            </Text>
          </Column>
          <Column style={{ padding: '12px 16px', verticalAlign: 'top' }}>
            <Text
              className={CLASS.ink}
              style={{ ...text.small, color: COLORS.ink, fontWeight: 500 }}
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
    <Section style={{ marginTop: '12px' }}>
      {steps.map(({ title, detail }, index) => (
        <Row key={title} style={{ marginTop: '16px' }}>
          <Column style={{ verticalAlign: 'top', width: '40px' }}>
            <Text
              style={{
                backgroundColor: COLORS.stage,
                borderRadius: '6px',
                color: COLORS.stageInk,
                fontFamily: FONTS.mono,
                fontSize: '13px',
                fontWeight: 700,
                height: '28px',
                lineHeight: '28px',
                margin: 0,
                textAlign: 'center',
                width: '28px',
              }}
            >
              {String(index + 1).padStart(2, '0')}
            </Text>
          </Column>
          <Column style={{ verticalAlign: 'top' }}>
            <Text className={CLASS.ink} style={{ ...text.body, fontWeight: 700 }}>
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
        border: `1px solid ${COLORS.line}`,
        borderRadius: '8px',
        marginTop: '24px',
        padding: '24px 16px',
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
          letterSpacing: '0.28em',
          lineHeight: '40px',
          margin: 0,
          paddingLeft: '0.28em',
        }}
      >
        {code}
      </Text>
      <Text className={CLASS.muted} style={{ ...text.small, marginTop: '8px' }}>
        {caption}
      </Text>
    </Section>
  );
}
