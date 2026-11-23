import type { FunctionSheet } from '@mela/contracts';
import { adDay, bsDate, formatMoney, inNepaliDigits, timeOf } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { HeadlineFigure } from '@mela/native/ui/stat';
import { Button, Chip } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { phoneText } from '../../shared/phone-text';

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
 * Share of the A4 kitchen copy, then the plates as the page's figure, the notes where there are
 * some, the family, the menu and the add-ons, the copy's lack of money said under them. The
 * family's number and what they still owe show only when the API sends them, which it does by
 * role.
 */
export function FunctionSheetScreen(props: FunctionSheetScreenProps) {
  const { sheet, notices, isPrinting, onPrint, onShare } = props;
  const t = useTranslations('functions');
  const language = useLocale();
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const plates = sheet.plates === null ? t('platesUnknown') : digits(String(sheet.plates));
  const notes = sheet.notes.trim();

  return (
    <>
      <Heading sheet={sheet} />
      {notices}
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
      <HeadlineFigure
        accessibilityLabel={`${t('plates')}, ${plates}`}
        label={t('plates')}
        value={plates}
      />
      {notes !== '' && (
        <Section title={t('notes')}>
          <Text className="text-base text-foreground">{notes}</Text>
        </Section>
      )}
      <Facts {...props} />
      <Menu sheet={sheet} />
    </>
  );
}

type HeadingProps = { sheet: FunctionSheet };

/**
 * The page's title: the family and the occasion, then when and where under it on two short lines,
 * the Nepali day with the AD one, the hours and the hall; a hold's chip over them.
 */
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
    <View className="gap-1.5">
      {sheet.status === 'HELD' && (
        <View className="flex-row pb-0.5">
          <Chip color="warning" size="sm" variant="soft">
            {t('held')}
          </Chip>
        </View>
      )}
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {`${sheet.familyName} · ${occasion(sheet.occasion)}`}
      </Text>
      <View>
        <Text className="text-sm text-muted">
          {`${bsDate(sheet.date, language)} · ${adDay(sheet.date, language)}`}
        </Text>
        <Text className="text-sm text-muted">{`${times} · ${sheet.hallName} · ${sheet.shiftName}`}</Text>
      </View>
    </View>
  );
}

/** What the reader may see of the family, what they still owe, and the way to their booking. */
function Facts({ sheet, canOpenBooking, onCall, onOpenBooking }: FunctionSheetScreenProps) {
  const t = useTranslations('functions');
  const phone = sheet.familyPhone;

  if (phone === null && !sheet.balanceDue && !canOpenBooking) {
    return null;
  }

  return (
    <ListCard>
      {phone !== null && (
        <ListRow
          accessory={
            <Button
              accessibilityLabel={t('callShort')}
              className="size-9"
              isIconOnly
              onPress={() => {
                onCall(phone);
              }}
              size="sm"
              variant="secondary"
            >
              <Icon name="call" size={15} tone="accent-soft-foreground" />
            </Button>
          }
          key="contact"
          subtitle={t('contact')}
          title={phoneText(phone)}
        />
      )}
      {sheet.balanceDue && (
        <ListRow key="balance" title={t('balanceDue')} value={formatMoney(sheet.balanceDue)} />
      )}
      {canOpenBooking && <ListRow key="booking" onPress={onOpenBooking} title={t('booking')} />}
    </ListCard>
  );
}

type MenuProps = { sheet: FunctionSheet };

/**
 * What is cooked, from which package, with whether the hall comes with it as the footnote; then
 * what is set up beside it, and, under all of it, that the printed copy carries no money.
 */
function Menu({ sheet }: MenuProps) {
  const t = useTranslations('functions');

  return (
    <>
      <Section footer={sheet.hallIncluded ? t('hallIncluded') : t('hallExtra')} title={t('menu')}>
        {sheet.package ? (
          <View className="gap-1.5">
            <Text className="text-base font-semibold text-foreground">{sheet.package.name}</Text>
            {sheet.package.menu.map((dish) => (
              <Text className="text-base text-foreground" key={dish}>{`• ${dish}`}</Text>
            ))}
          </View>
        ) : (
          <Text className="text-base text-foreground">{t('hallOnly')}</Text>
        )}
      </Section>
      <Section footer={t('printHint')} title={t('addOns')}>
        {sheet.addOns.length === 0 ? (
          <EmptyState icon="gift" isInline title={t('noAddOns')} />
        ) : (
          <View className="gap-1.5">
            {sheet.addOns.map(({ name, quantity }) => (
              <Text className="text-base text-foreground" key={name}>
                {`• ${t('addOn', { name, quantity })}`}
              </Text>
            ))}
          </View>
        )}
      </Section>
    </>
  );
}
