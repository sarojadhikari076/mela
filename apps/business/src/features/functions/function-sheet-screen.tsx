import type { FunctionSheet } from '@mela/contracts';
import { adDay, bsDate, formatMoney, inNepaliDigits, timeOf } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { StatCard } from '@mela/native/ui/stat';
import { Button, Card, Chip } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

type FunctionSheetScreenProps = {
  sheet: FunctionSheet;
  notices?: ReactNode;
  isPrinting: boolean;
  /** For those who may open the booking. */
  canOpenBooking: boolean;
  onPrint: () => void;
  onShare: () => void;
  onCall: (phone: string) => void;
  onOpenBooking: () => void;
};

/**
 * One function as the kitchen, the decorators and the floor read it (doc 22, P1h; decisions 680,
 * 1000 and 1015), inside its running page: the family and the occasion, where and when, Print and
 * Share of the A4 kitchen copy (which never carries money), then the plates, large, the notes and
 * the family, the menu and the add-ons. The family's number and what they still owe show only
 * when the API sends them, which it does by role.
 */
export function FunctionSheetScreen(props: FunctionSheetScreenProps) {
  const { sheet, notices, isPrinting, onPrint, onShare } = props;
  const t = useTranslations('functions');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);

  return (
    <>
      <Heading sheet={sheet} />
      {notices}
      <View className="gap-2">
        <View className="flex-row gap-3">
          <Button className="flex-1" isDisabled={isPrinting} onPress={onPrint}>
            <Icon name="print" size={17} tone="accent-foreground" />
            <Button.Label>{t('printShort')}</Button.Label>
          </Button>
          <Button className="flex-1" isDisabled={isPrinting} onPress={onShare} variant="secondary">
            <Icon name="share" size={17} tone="accent-soft-foreground" />
            <Button.Label>{t('sharePdf')}</Button.Label>
          </Button>
        </View>
        <Text className="text-center text-xs text-muted">{t('printHint')}</Text>
      </View>
      <StatCard
        accessibilityLabel={`${t('plates')}, ${sheet.plates === null ? t('platesUnknown') : String(sheet.plates)}`}
        icon="food"
        isHero
        label={t('plates')}
        value={sheet.plates === null ? t('platesUnknown') : digits(String(sheet.plates))}
      />
      <Facts {...props} />
      <Menu sheet={sheet} />
    </>
  );
}

type HeadingProps = { sheet: FunctionSheet };

/** The page's title: the family and the occasion large, then where and when, and a hold's chip. */
function Heading({ sheet }: HeadingProps) {
  const t = useTranslations('functions');
  const occasion = useTranslations('booking.occasion');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const times = t('times', {
    start: digits(timeOf(sheet.startMinute)),
    end: digits(timeOf(sheet.endMinute)),
  });

  return (
    <View className="gap-2">
      {sheet.status === 'HELD' && (
        <View className="flex-row">
          <Chip color="warning" size="sm" variant="soft">
            {t('held')}
          </Chip>
        </View>
      )}
      <Text
        accessibilityRole="header"
        className="text-[28px] font-bold leading-[35px] text-foreground"
      >
        {`${sheet.familyName} · ${occasion(sheet.occasion)}`}
      </Text>
      <Text className="text-base text-muted">
        {`${sheet.hallName} · ${sheet.shiftName} · ${bsDate(sheet.date, language)} (${adDay(sheet.date, language)}) · ${times}`}
      </Text>
    </View>
  );
}

/** The notes, then what the reader may see of the family, and the way to their booking. */
function Facts({ sheet, canOpenBooking, onCall, onOpenBooking }: FunctionSheetScreenProps) {
  const t = useTranslations('functions');
  const phone = sheet.familyPhone;

  return (
    <View className="gap-5">
      <View className="gap-1">
        <Text className="text-[13px] font-medium text-muted">{t('notes')}</Text>
        <Text className="text-base text-foreground">{sheet.notes.trim() || t('none_')}</Text>
      </View>
      <ListCard inset="leading">
        {phone !== null && (
          <ListRow
            key="contact"
            leading={<IconTile name="person" />}
            subtitle={t('contact')}
            title={phone}
            trailing={
              <Button
                onPress={() => {
                  onCall(phone);
                }}
                size="sm"
                variant="secondary"
              >
                <Icon name="call" size={15} tone="accent-soft-foreground" />
                <Button.Label>{t('callShort')}</Button.Label>
              </Button>
            }
          />
        )}
        {sheet.balanceDue && (
          <ListRow
            key="balance"
            leading={<IconTile name="money" />}
            title={t('balanceDue')}
            value={formatMoney(sheet.balanceDue)}
          />
        )}
        {canOpenBooking && (
          <ListRow
            key="booking"
            leading={<IconTile name="orders" />}
            onPress={onOpenBooking}
            title={t('booking')}
          />
        )}
      </ListCard>
    </View>
  );
}

type MenuProps = { sheet: FunctionSheet };

/** What is cooked, from which package, and what is set up beside it. */
function Menu({ sheet }: MenuProps) {
  const t = useTranslations('functions');

  return (
    <>
      <Section title={t('menu')}>
        <Card className="gap-2 p-4">
          {sheet.package ? (
            <>
              <Text className="text-base font-semibold text-foreground">{sheet.package.name}</Text>
              {sheet.package.menu.map((dish) => (
                <Text className="text-base text-foreground" key={dish}>{`• ${dish}`}</Text>
              ))}
            </>
          ) : (
            <Text className="text-base text-foreground">{t('hallOnly')}</Text>
          )}
          <Text className="pt-1 text-xs text-muted">
            {sheet.hallIncluded ? t('hallIncluded') : t('hallExtra')}
          </Text>
        </Card>
      </Section>
      <Section title={t('addOns')}>
        <Card className="gap-2 p-4">
          {sheet.addOns.length === 0 ? (
            <Text className="text-base text-muted">{t('none_')}</Text>
          ) : (
            sheet.addOns.map(({ name, quantity }) => (
              <Text className="text-base text-foreground" key={name}>
                {`• ${t('addOn', { name, quantity })}`}
              </Text>
            ))
          )}
        </Card>
      </Section>
    </>
  );
}
