import type { Appearance } from '@stripe/stripe-js';

/**
 * Stripe's form is an iframe that can't read our tokens, and takes no oklch, so these are the
 * tokens from `packages/ui/theme.css` written as hex. Keep the two in step.
 */
const THEMES = {
  dark: {
    field: '#0d0d0d',
    edge: '#696969',
    text: '#fcfcfc',
    muted: '#a0a0a0',
    danger: '#f75e50',
  },
  light: {
    field: '#ffffff',
    edge: '#898989',
    text: '#181818',
    muted: '#666666',
    danger: '#b20710',
  },
};

const ACCENT = '#e50914';

export function stripeAppearance(isDark: boolean): Appearance {
  const { field, edge, text, muted, danger } = THEMES[isDark ? 'dark' : 'light'];

  return {
    theme: isDark ? 'night' : 'stripe',
    variables: {
      colorPrimary: ACCENT,
      colorBackground: field,
      colorText: text,
      colorTextSecondary: muted,
      colorTextPlaceholder: muted,
      colorDanger: danger,
      borderRadius: '2px',
      fontFamily: 'system-ui, sans-serif',
    },
    rules: {
      '.Input': { borderColor: edge, boxShadow: 'none' },
      '.Tab': { borderColor: edge, boxShadow: 'none' },
      '.Input:focus': { borderColor: ACCENT, boxShadow: `0 0 0 1px ${ACCENT}` },
    },
  };
}
