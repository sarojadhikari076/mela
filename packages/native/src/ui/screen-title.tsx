import { cn } from 'heroui-native';
import type { TextProps } from 'react-native';

import { Text } from '../text';

/**
 * The three sizes a screen's title takes (decision 1064, doc 04), from `type.css`'s scale.
 *
 * - `large`, 34: a tab in Mela, as iOS's large title, the largest words on the screen.
 * - `title`, 28: a tab in Mela Business; a public page a link opens, such as an event, a listing
 *   or an invitation; and a screen that is one moment, such as signing in or a paid checkout.
 * - `page`, 22: a page pushed over a list, such as a booking, an order, a quote or an issue.
 */
const SIZES = {
  large: 'text-5xl',
  title: 'text-3xl',
  page: 'text-2xl',
} as const;

export type ScreenTitleVariant = keyof typeof SIZES;

export type ScreenTitleProps = Omit<TextProps, 'accessibilityRole'> & {
  variant: ScreenTitleVariant;
};

/**
 * A screen's title: bold, in the text colour, read as a header. One component rather than a
 * size each screen writes, so a pushed page can't drift to a tab's size, and every step from 28 up
 * keeps the 1.25 line-height that Devanagari needs.
 */
export function ScreenTitle({ variant, className, ...props }: ScreenTitleProps) {
  return (
    <Text
      accessibilityRole="header"
      className={cn(SIZES[variant], 'font-bold text-foreground', className)}
      {...props}
    />
  );
}
