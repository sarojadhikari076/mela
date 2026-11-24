import type { ReactNode } from 'react';
import { Button as EmailButton, Link, Section, Text } from 'react-email';

import { useWords } from '../i18n.js';

import { useAccent } from './brand.js';
import { CLASS, COLORS, FONTS, LAYOUT, text } from './theme.js';

export type ButtonProps = {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
};

/**
 * One primary action per email, as on every screen (doc 04). 48px tall, for a thumb, and the
 * column's full width on a phone. Classic Outlook draws its corners square, which is fine.
 */
export function Button({ href, children, variant = 'primary' }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const accent = useAccent();

  return (
    <EmailButton
      className={isPrimary ? CLASS.button : `${CLASS.button} ${CLASS.secondary}`}
      href={href}
      style={{
        backgroundColor: isPrimary ? accent : 'transparent',
        border: `1px solid ${isPrimary ? accent : COLORS.ink}`,
        borderRadius: LAYOUT.controlRadius,
        color: isPrimary ? COLORS.onAccent : COLORS.ink,
        display: 'inline-block',
        fontFamily: FONTS.body,
        fontSize: '16px',
        fontWeight: 700,
        lineHeight: '22px',
        padding: '13px 24px',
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
  return <Section style={{ marginTop: '28px' }}>{children}</Section>;
}

export type FallbackLinkProps = {
  href: string;
  label?: string;
};

/** A plain link for the line under a button, for a client that hides buttons. */
export function FallbackLink({ href, label }: FallbackLinkProps) {
  const t = useWords();

  return (
    <Text className={CLASS.muted} style={{ ...text.fine, marginTop: '16px' }}>
      {label ?? t('layout.orOpen')}:{' '}
      <Link
        className={CLASS.muted}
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
