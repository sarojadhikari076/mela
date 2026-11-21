import type { FunctionSheet } from '@mela/contracts';
import { adDay, bsDate, formatMoney, inNepaliDigits, timeOf } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip, Separator } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { TabScroll } from '../../shared/tab-scroll';

type FunctionSheetScreenProps = {
  sheet: FunctionSheet;
  notices?: ReactNode;
  isPrinting: boolean;
  isRefreshing: boolean;
  /** For those who may open the booking. */
  canOpenBooking: boolean;
  onPrint: () => void;
  onShare: () => void;
  onCall: (phone: string) => void;
  onOpenBooking: () => void;
  onRefresh: () => void;
};

/**
 * One function as the kitchen, the decorators and the floor read it (doc 22, P1h; decision 680;
 * decision 1000): the family and the occasion, where and when, Print and Share of the A4 kitchen
 * copy (which never carries money), then the plates, large, the menu, the add-ons and the notes.
 * The family's number and what they still owe show only when the API sends them, which it does by
 * role.
 */
export function FunctionSheetScreen(props: FunctionSheetScreenProps) {
  const { sheet, notices, isPrinting, isRefreshing, onPrint, onShare, onRefresh } = props;
  const t = useTranslations('functions');
  const occasion = useTranslations('booking.occasion');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const times = t('times', {
    start: digits(timeOf(sheet.startMinute)),
    end: digits(timeOf(sheet.endMinute)),
  });

  return (
    <TabScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
          {`${sheet.familyName} · ${occasion(sheet.occasion)}`}
        </Text>
        <Text className="text-base text-muted">
          {`${sheet.hallName} · ${sheet.shiftName} · ${bsDate(sheet.date, language)} (${adDay(sheet.date, language)}) · ${times}`}
        </Text>
        {sheet.status === 'HELD' && (
          <Chip className="self-start" color="warning" size="sm" variant="soft">
            {t('held')}
          </Chip>
        )}
      </View>
      {notices}
      <View className="flex-row gap-2">
        <Button className="flex-1" isDisabled={isPrinting} onPress={onPrint}>
          {t('printShort')}
        </Button>
        <Button className="flex-1" isDisabled={isPrinting} onPress={onShare} variant="secondary">
          {t('sharePdf')}
        </Button>
      </View>
      <Text className="-mt-3 text-xs text-muted">{t('printHint')}</Text>
      <Facts {...props} digits={digits} />
      <Menu sheet={sheet} />
    </TabScroll>
  );
}

type FactsProps = FunctionSheetScreenProps & { digits: (value: string) => string };

/** The plates, large, then the notes and what the reader may see of the family. */
function Facts({ sheet, canOpenBooking, digits, onCall, onOpenBooking }: FactsProps) {
  const t = useTranslations('functions');
  const phone = sheet.familyPhone;

  return (
    <Card>
      <Card.Body className="gap-3">
        <Text className="text-sm text-muted">{t('plates')}</Text>
        <Text className="text-4xl font-bold tabular-nums text-foreground">
          {sheet.plates === null ? t('platesUnknown') : digits(String(sheet.plates))}
        </Text>
        <Separator />
        <Fact label={t('notes')}>{sheet.notes.trim() || t('none_')}</Fact>
        {phone !== null && (
          <View className="flex-row items-center justify-between gap-3">
            <Fact label={t('contact')}>{phone}</Fact>
            <Button
              onPress={() => {
                onCall(phone);
              }}
              size="sm"
              variant="secondary"
            >
              {t('callShort')}
            </Button>
          </View>
        )}
        {sheet.balanceDue && <Fact label={t('balanceDue')}>{formatMoney(sheet.balanceDue)}</Fact>}
        {canOpenBooking && (
          <Button className="self-start" onPress={onOpenBooking} size="sm" variant="ghost">
            {t('booking')}
          </Button>
        )}
      </Card.Body>
    </Card>
  );
}

type FactProps = { label: string; children: string };

function Fact({ label, children }: FactProps) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className="text-sm text-muted">{label}</Text>
      <Text className="text-base text-foreground">{children}</Text>
    </View>
  );
}

type MenuProps = { sheet: FunctionSheet };

/** What is cooked, from which package, and what is set up beside it. */
function Menu({ sheet }: MenuProps) {
  const t = useTranslations('functions');

  return (
    <>
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {t('menu')}
        </Text>
        <Card>
          <Card.Body className="gap-2">
            {sheet.package ? (
              <>
                <Text className="text-base font-medium text-foreground">{sheet.package.name}</Text>
                {sheet.package.menu.map((dish) => (
                  <Text key={dish} className="text-base text-foreground">{`• ${dish}`}</Text>
                ))}
              </>
            ) : (
              <Text className="text-sm text-muted">{t('hallOnly')}</Text>
            )}
            <Text className="text-xs text-muted">
              {sheet.hallIncluded ? t('hallIncluded') : t('hallExtra')}
            </Text>
          </Card.Body>
        </Card>
      </View>
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {t('addOns')}
        </Text>
        <Card>
          <Card.Body className="gap-2">
            {sheet.addOns.length === 0 ? (
              <Text className="text-sm text-muted">{t('none_')}</Text>
            ) : (
              sheet.addOns.map(({ name, quantity }) => (
                <Text key={name} className="text-base text-foreground">
                  {`• ${t('addOn', { name, quantity })}`}
                </Text>
              ))
            )}
          </Card.Body>
        </Card>
      </View>
    </>
  );
}
