import type { GivenGift } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import { PageScroll } from '../../shared/page-frame';

export type GivenScreenProps = {
  given: readonly GivenGift[];
  currency: string;
  onAdd: () => void;
  onOpen: (gift: GivenGift) => void;
};

/**
 * What the family gave at other households' functions (decision 956), noted by the host so the
 * ledger can say, beside each household tonight, what the family gave them before. The host's own
 * book, kept by their number across every function.
 */
export function GivenScreen({ given, currency, onAdd, onOpen }: GivenScreenProps) {
  const t = useTranslations('gifts.given');
  const methods = useTranslations('gifts.form.methods');
  const words = useFunctionWords();

  return (
    <PageScroll>
      <View className="gap-1">
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {t('title')}
        </Text>
        <Text className="text-sm text-muted">{t('description')}</Text>
      </View>
      <Section action={{ label: t('add'), icon: 'add', onPress: onAdd }} title={t('noted')}>
        {given.length === 0 ? (
          <Text className="text-base text-muted">{t('none')}</Text>
        ) : (
          <ListCard inset="leading" look="inset">
            {given.map((gift) => (
              <ListRow
                key={gift.id}
                leading={<IconTile name="send" />}
                onPress={() => {
                  onOpen(gift);
                }}
                pressOpens="menu"
                subtitle={[
                  methods(gift.method),
                  words.bs(gift.givenOn),
                  gift.amountMinor === null ? null : gift.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                subtitleLines={2}
                title={gift.household}
                value={
                  gift.amountMinor === null
                    ? (gift.note ?? '')
                    : words.money(gift.amountMinor, currency)
                }
              />
            ))}
          </ListCard>
        )}
      </Section>
    </PageScroll>
  );
}
