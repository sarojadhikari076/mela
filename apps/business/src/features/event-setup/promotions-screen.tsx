import { PROMO_STATES, type PromoCodeView, type PromoState } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow, type RowTone } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { HeaderActions } from '../../shared/header-actions';
import type { ListTotal } from '../../shared/paging';
import type { RowActionSet } from '../../shared/row-action-set';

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
  /** The first page, which says how many codes there are in all. */
  total?: ListTotal;
  /** What a long press and a swipe offer on a code (decision 1082): the menu's own actions. */
  actionsOf?: (code: PromoCodeView) => RowActionSet;
};

const EVERY = 'ALL';

/**
 * How a code stands, as a word leading its line (doc 04: a state is a word, not a chip): paused or
 * waiting amber, done grey. Active, the usual state, says nothing.
 */
const STATE_TONES = {
  ACTIVE: null,
  PAUSED: 'warning',
  SCHEDULED: 'warning',
  ENDED: 'muted',
  USED_UP: 'muted',
} as const satisfies Record<PromoState, RowTone | null>;

type CodeLineProps = {
  code: PromoCodeView;
  onOpen: (code: PromoCodeView) => void;
  actions?: RowActionSet;
};

/** One code: how it stands unless it's active, what it takes off, and how often it's been used. */
function CodeLine({ code, onOpen, actions }: CodeLineProps) {
  const cancel = useTranslations('eventSetup');
  const states = useTranslations('promoLabels.state');
  const labels = useTranslations('promoLabels');
  const words = useTranslations('eventSetup');
  const t = useTranslations('promotions');
  const tone = STATE_TONES[code.state];
  const menu: RowMenu | undefined = actions && {
    title: code.code,
    cancel: cancel('keep'),
    actions: actions.menu,
  };

  return (
    <ListRow
      accessibilityLabel={t('rowActions', { code: code.code })}
      menu={menu}
      onPress={() => {
        onOpen(code);
      }}
      pressOpens="menu"
      subtitle={[
        tone === null ? null : states(code.state),
        code.discountType === 'PERCENT'
          ? labels('percentOff', { percent: code.value / 100 })
          : labels('amountOff', {
              amount: formatMoney({ amountMinor: code.value, currency: code.currency }),
            }),
        code.maxUses === null
          ? words('codeUsed', { used: code.used })
          : words('codeUsedOf', { used: code.used, max: code.maxUses }),
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      subtitleTone={tone ?? 'muted'}
      swipes={actions && { trailing: actions.swipes }}
      title={code.code}
    />
  );
}

/**
 * An event's promo codes (decision 1023), the web's on a phone: found by code, narrowed by how each
 * stands, a page at a time, each opened to edit or, if nobody has used it, delete. Adding one is the
 * "+" in the page's bar (decision 1080).
 */
export function PromotionsScreen(props: PromotionsScreenProps) {
  const t = useTranslations('promotions');
  const words = useTranslations('eventSetup');
  const states = useTranslations('promoLabels.state');
  const isFiltered = props.search !== '' || props.state !== null;

  return (
    <>
      <HeaderActions primary={{ label: t('add'), icon: 'add', onPress: props.onAdd }} />
      <PagedList
        emptyIcon="promo"
        failed={props.failed}
        hasMore={props.hasMore}
        isRefreshing={props.isRefreshing}
        keyOf={({ id }) => id}
        onMore={props.onMore}
        onRefresh={props.onRefresh}
        onRetry={props.onRetry}
        render={(code) => (
          <CodeLine actions={props.actionsOf?.(code)} code={code} onOpen={props.onOpen} />
        )}
        rows={props.codes}
        summary={props.total === undefined ? undefined : t('count', { count: props.total.total })}
        top={
          <View className="gap-4">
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
    </>
  );
}
