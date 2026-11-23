import { formatDateTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Button, Skeleton } from 'heroui-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { usePriceLine } from '../../shared/event-words';

import type { Sale } from './event-sale';

/** The bar's height above the home indicator, which the page leaves free at its foot. */
export const BUY_BAR_HEIGHT = 84;

type FrameProps = { children: ReactNode };

/**
 * The bar floats over the page's foot: on iOS 26 a Liquid Glass panel clear of the home indicator,
 * as Safari's and Music's bottom bars float, and elsewhere the page's surface with a hairline
 * above it, edge to edge. `GlassView` isn't one of React Native's own views, so it takes styles,
 * not class names.
 */
function Frame({ children }: FrameProps) {
  const { bottom } = useSafeAreaInsets();

  if (isLiquidGlassAvailable()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: Math.max(bottom - 8, 8),
          borderRadius: 30,
          overflow: 'hidden',
        }}
      >
        <View className="flex-row items-center gap-4 py-3 pl-5 pr-3">{children}</View>
      </GlassView>
    );
  }

  return (
    <View
      className="absolute inset-x-0 bottom-0 border-separator bg-background"
      style={{ borderTopWidth: StyleSheet.hairlineWidth }}
    >
      <View
        className="flex-row items-center gap-4 px-5 pt-3"
        style={{ paddingBottom: Math.max(bottom, 12) }}
      >
        {children}
      </View>
    </View>
  );
}

type BuyBarProps = {
  /** Undefined while availability is read. */
  sale: Sale | undefined;
  timeZone: string;
  isHolding: boolean;
  onBuy: () => void;
};

/**
 * The page's one action (doc 04's sticky bar, decision 1038): what it costs from, all-in, beside
 * Get tickets. When nothing can be bought it says why in the button's place, and says when sales
 * open if that's known, so the buyer never presses into a dead end.
 */
export function BuyBar({ sale, timeZone, isHolding, onBuy }: BuyBarProps) {
  const t = useTranslations('event');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const priceLine = usePriceLine();

  if (sale === undefined) {
    return (
      <Frame>
        <Skeleton className="h-5 flex-1 rounded-md" />
        <Skeleton className="h-12 w-36 rounded-full" />
      </Frame>
    );
  }

  if (sale.kind === 'onSale') {
    const price = priceLine({ fromPrice: sale.fromPrice, fromPaidPrice: sale.fromPaidPrice });

    return (
      <Frame>
        <View className="flex-1 gap-0.5">
          {price !== null && (
            <Text className="text-lg font-bold text-foreground" numberOfLines={1}>
              {price}
            </Text>
          )}
          <Text className="text-xs text-muted">{t('allIn')}</Text>
        </View>
        <Button isDisabled={isHolding} onPress={onBuy} size="lg">
          {t('getTickets')}
        </Button>
      </Frame>
    );
  }

  const reason =
    sale.kind === 'soon'
      ? sale.opensAt === null
        ? t('soon')
        : t('opensAt', { when: formatDateTimeIn(sale.opensAt, { timeZone, language }) })
      : t(`sale.${sale.kind}`);

  // One wide, quiet bar that says why, as DICE's sold-out button does: nothing to press.
  return (
    <Frame>
      <Button className="flex-1" isDisabled size="lg" variant="secondary">
        {reason}
      </Button>
    </Frame>
  );
}
