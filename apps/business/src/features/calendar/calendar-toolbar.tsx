import type { Calendar } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { FilterBar, TogglePill } from '@mela/native/ui/segment';
import { Button, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

import type { CalendarChoice } from './calendar-choice';

const ALL_HALLS = 'all';

export type CalendarToolbarProps = {
  /** "Mangsir 2083", and the AD months it spans under it, "Nov–Dec 2026". */
  monthTitle: string;
  monthSpan?: string;
  calendar: Calendar | undefined;
  choice: CalendarChoice;
  hasViews: boolean;
  onStep: (by: -1 | 1) => void;
  onToday: () => void;
  onChoose: (next: Partial<CalendarChoice>) => void;
};

/**
 * The way about the months, as iOS's Calendar heads one: the month's name with the AD months under
 * it, Today, and the arrows either side. Then what to show: the view, and saait days only beside
 * one hall or all, in one row.
 */
export function CalendarToolbar({
  monthTitle,
  monthSpan,
  calendar,
  choice,
  hasViews,
  onStep,
  onToday,
  onChoose,
}: CalendarToolbarProps) {
  const t = useTranslations('calendar');

  return (
    <View className="gap-4">
      <MonthNav monthSpan={monthSpan} monthTitle={monthTitle} onStep={onStep} onToday={onToday} />
      {hasViews && (
        <Choice
          label={t('title')}
          onChange={(view) => {
            onChoose({ view });
          }}
          options={[
            { value: 'month', label: t('viewMonth') },
            { value: 'halls', label: t('viewHalls') },
          ]}
          value={choice.view}
        />
      )}
      <HallFilter calendar={calendar} choice={choice} onChoose={onChoose} />
    </View>
  );
}

type MonthNavProps = Pick<CalendarToolbarProps, 'monthTitle' | 'monthSpan' | 'onStep' | 'onToday'>;

function MonthNav({ monthTitle, monthSpan, onStep, onToday }: MonthNavProps) {
  const t = useTranslations('calendar');

  return (
    <View className="flex-row items-center gap-1">
      <View className="flex-1 gap-0.5">
        <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
          {monthTitle}
        </Text>
        {monthSpan !== undefined && <Text className="text-sm text-muted">{monthSpan}</Text>}
      </View>
      <PressableFeedback
        accessibilityRole="button"
        animation={{ scale: { value: 0.96 } }}
        className="mr-1 h-8 justify-center rounded-full bg-default px-3.5"
        hitSlop={6}
        onPress={onToday}
      >
        <Text className="text-sm font-semibold text-accent">{t('today')}</Text>
      </PressableFeedback>
      <Button
        accessibilityLabel={t('previous')}
        isIconOnly
        onPress={() => {
          onStep(-1);
        }}
        size="sm"
        variant="ghost"
      >
        <Icon name="chevronLeft" size={17} tone="default-foreground" weight="semibold" />
      </Button>
      <Button
        accessibilityLabel={t('next')}
        isIconOnly
        onPress={() => {
          onStep(1);
        }}
        size="sm"
        variant="ghost"
      >
        <Icon name="chevronRight" size={17} tone="default-foreground" weight="semibold" />
      </Button>
    </View>
  );
}

type HallFilterProps = Pick<CalendarToolbarProps, 'calendar' | 'choice' | 'onChoose'>;

/**
 * Saait days only, as a pill that turns amber, then one hall or every one, as pills in the same
 * row that scrolls sideways where the venue has more than one (decision 1015).
 */
function HallFilter({ calendar, choice, onChoose }: HallFilterProps) {
  const t = useTranslations('calendar');
  const booking = useTranslations('bookings.booking');
  const halls = calendar?.halls ?? [];
  const saait = (
    <TogglePill
      icon="sparkles"
      isOn={choice.saaitOnly}
      label={t('saaitOnly')}
      onToggle={(saaitOnly) => {
        onChoose({ saaitOnly });
      }}
    />
  );

  if (halls.length < 2) {
    return <View className="flex-row">{saait}</View>;
  }

  return (
    <FilterBar
      label={booking('hall')}
      leading={saait}
      onChange={(hall) => {
        onChoose({ hall: hall === ALL_HALLS ? null : hall });
      }}
      options={[
        { value: ALL_HALLS, label: t('allHalls') },
        ...halls.map(({ id, name }) => ({ value: id, label: name })),
      ]}
      value={choice.hall ?? ALL_HALLS}
    />
  );
}
