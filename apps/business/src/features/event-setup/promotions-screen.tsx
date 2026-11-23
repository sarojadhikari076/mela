import { PROMO_STATES, type PromoCodeView, type PromoState } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';

export type PromotionsScreenProps = {
  search: string;
  onSearch: (search: string) => void;
  state: PromoState | null;
  onState: (state: PromoState | null) => void;
  /** Undefined until the API has answered. */
  codes: PromoCodeView[] | undefined;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onAdd: () => void;
  /** Opens what can be done to it: edit, or delete one nobody has used. */
  onOpen: (code: PromoCodeView) => void;
};

const EVERY = 'ALL';

/** How a code stands, as the chip a ticket's state wears: live green, waiting amber, done grey. */
const STATE_COLORS = {
  ACTIVE: 'success',
  PAUSED: 'warning',
  SCHEDULED: 'warning',
  ENDED: 'default',
  USED_UP: 'default',
} as const satisfies Record<PromoState, 'success' | 'warning' | 'default'>;

type CodeLineProps = { code: PromoCodeView; onOpen: (code: PromoCodeView) => void };

/** One code: what it takes off and how often it's been used, and how it stands at its end. */
function CodeLine({ code, onOpen }: CodeLineProps) {
  const states = useTranslations('promoLabels.state');
  const labels = useTranslations('promoLabels');
  const words = useTranslations('eventSetup');
  const t = useTranslations('promotions');

  return (
    <ListRow
      accessibilityLabel={t('rowActions', { code: code.code })}
      onPress={() => {
        onOpen(code);
      }}
      pressOpens="menu"
      subtitle={[
        code.discountType === 'PERCENT'
          ? labels('percentOff', { percent: code.value / 100 })
          : labels('amountOff', {
              amount: formatMoney({ amountMinor: code.value, currency: code.currency }),
            }),
        code.maxUses === null
          ? words('codeUsed', { used: code.used })
          : words('codeUsedOf', { used: code.used, max: code.maxUses }),
      ].join(' · ')}
      title={code.code}
      trailing={
        <Chip color={STATE_COLORS[code.state]} size="sm" variant="soft">
          {states(code.state)}
        </Chip>
      }
    />
  );
}

/**
 * An event's promo codes (decision 1023), the web's on a phone: found by code, narrowed by how each
 * stands, a page at a time, each opened to edit or, if nobody has used it, delete.
 */
export function PromotionsScreen(props: PromotionsScreenProps) {
  const t = useTranslations('promotions');
  const words = useTranslations('eventSetup');
  const states = useTranslations('promoLabels.state');
  const isFiltered = props.search !== '' || props.state !== null;

  return (
    <PagedList
      emptyIcon="promo"
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      keyOf={({ id }) => id}
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(code) => <CodeLine code={code} onOpen={props.onOpen} />}
      rows={props.codes}
      top={
        <View className="gap-4">
          <Button onPress={props.onAdd}>
            <Icon name="add" size={17} tone="accent-foreground" />
            <Button.Label>{t('add')}</Button.Label>
          </Button>
          {/* Nothing to find or narrow until there's a code: the empty state says how to add one. */}
          {(isFiltered || (props.codes?.length ?? 0) > 0) && (
            <>
              <ListSearch label={t('search')} onChange={props.onSearch} value={props.search} />
              <Choice
                label={t('filterStatus')}
                onChange={(value) => {
                  props.onState(value === EVERY ? null : value);
                }}
                options={[
                  { value: EVERY, label: t('allStatuses') },
                  ...PROMO_STATES.map((value) => ({ value, label: states(value) })),
                ]}
                value={props.state ?? EVERY}
              />
            </>
          )}
        </View>
      }
      words={{
        emptyTitle: isFiltered ? t('noMatch') : t('empty'),
        emptyHint: isFiltered ? t('noMatchHint') : t('emptyHint'),
        failed: words('failed'),
        retry: words('retry'),
      }}
    />
  );
}
