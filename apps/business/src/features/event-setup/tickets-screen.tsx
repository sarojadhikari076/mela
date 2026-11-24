import {
  CATEGORY_STARTERS,
  type CategoryView,
  type EventView,
  type TicketTypeView,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { PickerSheet, type PickerSheetRef } from '@mela/native/ui/picker-sheet';
import { InsetRows, ListCard, ListRow, type RowTone } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Card, cn, PressableFeedback, Separator } from 'heroui-native';
import { useRef } from 'react';
import { View } from 'react-native';
import Sortable from 'react-native-sortables';
import { useTranslations } from 'use-intl';

import { HeaderActions } from '../../shared/header-actions';

export type CategoryStarter = keyof typeof CATEGORY_STARTERS;

export type TicketsScreenProps = {
  /** Undefined until the API has answered. */
  categories: readonly CategoryView[] | undefined;
  tickets: readonly TicketTypeView[] | undefined;
  feeMode: EventView['feeMode'];
  failed: boolean;
  onRetry: () => void;
  onAddCategory: () => void;
  onStarter: (starter: CategoryStarter) => void;
  /** Opens what can be done to the category: add a ticket, edit, move, remove. */
  onCategory: (category: CategoryView) => void;
  onAddTicket: (categoryId: string) => void;
  /** Opens what can be done to the ticket: edit, copy, pause, move, archive. */
  onTicket: (ticket: TicketTypeView) => void;
  /** A ticket's long-press menu: what its ⋯ menu lists, from the same handlers. */
  menuOf: (ticket: TicketTypeView) => RowMenu;
  /** A ticket dropped in its category's list, before the one now after it, or last. */
  onMoveTicket: (ticket: TicketTypeView, beforeTicketTypeId: string | null) => void;
  /** The categories dropped into a new order, every one of them. */
  onReorderCategories: (categoryIds: string[]) => void;
};

/**
 * How a ticket's sales stand, as a word leading its line in the colour it means (doc 04: a state
 * is a word, not a chip): held back amber, sold out red, not selling grey. On sale, the usual
 * state, says nothing.
 */
const STATE_TONES = {
  ON_SALE: null,
  PAUSED: 'warning',
  WAITING_FOR_RELEASE: 'warning',
  SCHEDULED: 'warning',
  SOLD_OUT: 'danger',
  DRAFT: 'muted',
  ARCHIVED: 'muted',
  READY: 'muted',
  ENDED: 'muted',
} as const satisfies Record<TicketTypeView['salesState'], RowTone | null>;

type TicketLineProps = {
  ticket: TicketTypeView;
  onOpen: (ticket: TicketTypeView) => void;
  /** Its grip, which a finger holds to drag it, where its list can be reordered. */
  canMove: boolean;
  menu: RowMenu;
};

/**
 * One ticket: how it stands, its price and how many are left under its name, a grip at its start
 * to drag it into place, and a menu of what can be done to it, from its end and from a long press
 * (decision 1082). No swipes: the row is dragged by its grip inside a sortable list.
 */
function TicketLine({ ticket, onOpen, canMove, menu }: TicketLineProps) {
  const t = useTranslations('tickets.card');
  const states = useTranslations('ticketLabels.salesState');
  const words = useTranslations('eventSetup');
  const tone = STATE_TONES[ticket.salesState];

  return (
    <ListRow
      accessibilityHint={canMove ? words('dragHint') : undefined}
      leading={
        canMove ? (
          <Sortable.Handle>
            <View
              accessibilityLabel={words('dragLabel', { name: ticket.name })}
              className="-my-2 -ml-1 justify-center py-3 pr-1"
            >
              <Icon name="grip" size={16} tone="muted" />
            </View>
          </Sortable.Handle>
        ) : undefined
      }
      menu={menu}
      onPress={() => {
        onOpen(ticket);
      }}
      pressOpens="menu"
      subtitle={[
        tone === null ? null : states(ticket.salesState),
        ticket.kind === 'FREE' ? t('free') : formatMoney(ticket.price),
        ticket.saleMode === 'ADD_ON' ? t('addOn') : null,
        words('left', { available: ticket.stock.available, capacity: ticket.stock.capacity }),
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      subtitleTone={tone ?? 'muted'}
      title={ticket.name}
    />
  );
}

type CategoryPartProps = Pick<
  TicketsScreenProps,
  'onCategory' | 'onAddTicket' | 'onTicket' | 'onMoveTicket' | 'menuOf'
> & {
  category: CategoryView;
  tickets: readonly TicketTypeView[];
};

/**
 * A category's heading with "+" to add a ticket to it and its menu (decision 1082), and its tickets
 * in the order buyers see them, each dragged into place by its grip with a tick of the phone as it
 * lifts and lands (decision 1080). A category with none yet holds the row that adds the first.
 */
function CategoryPart({
  category,
  tickets,
  onCategory,
  onAddTicket,
  onTicket,
  onMoveTicket,
  menuOf,
}: CategoryPartProps) {
  const t = useTranslations('tickets.column');
  const words = useTranslations('eventSetup');
  const canMove = tickets.length > 1;

  return (
    <Section
      action={
        <View className="flex-row items-center gap-2">
          <HeadingButton
            icon="add"
            label={`${t('addTicket')}, ${category.name}`}
            onPress={() => {
              onAddTicket(category.id);
            }}
            tone="accent"
          />
          <HeadingButton
            icon="more"
            label={words('categoryActions', { name: category.name })}
            onPress={() => {
              onCategory(category);
            }}
          />
        </View>
      }
      title={category.name}
    >
      <Card className="overflow-hidden p-0">
        <InsetRows>
          <Sortable.Grid
            activeItemScale={1.02}
            columns={1}
            customHandle
            data={[...tickets]}
            hapticsEnabled
            keyExtractor={(ticket) => ticket.id}
            onDragEnd={({ data, fromIndex, toIndex }) => {
              const moved = data[toIndex];

              if (moved !== undefined && fromIndex !== toIndex) {
                onMoveTicket(moved, data[toIndex + 1]?.id ?? null);
              }
            }}
            renderItem={({ item, index }) => (
              <View className="bg-surface">
                {index > 0 && <Separator className="ml-4" />}
                <TicketLine canMove={canMove} menu={menuOf(item)} onOpen={onTicket} ticket={item} />
              </View>
            )}
            rowGap={0}
          />
          {tickets.length === 0 && (
            <ListRow
              leading={<IconTile name="add" />}
              onPress={() => {
                onAddTicket(category.id);
              }}
              pressOpens="action"
              title={t('addTicket')}
            />
          )}
        </InsetRows>
      </Card>
    </Section>
  );
}

type HeadingButtonProps = {
  icon: 'add' | 'more';
  label: string;
  onPress: () => void;
  tone?: 'accent';
};

/** A round button on a category's heading: "+" in the accent's soft fill, the menu in grey. */
function HeadingButton({ icon, label, onPress, tone }: HeadingButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={label}
      accessibilityRole="button"
      className={cn(
        'size-9 items-center justify-center rounded-full',
        tone === 'accent' ? 'bg-accent-soft' : 'bg-default',
      )}
      hitSlop={4}
      onPress={onPress}
    >
      <Icon
        name={icon}
        size={icon === 'add' ? 17 : 18}
        tone={tone === 'accent' ? 'accent-soft-foreground' : 'default-foreground'}
        weight="semibold"
      />
    </PressableFeedback>
  );
}

type CategoriesOrderProps = {
  ref: React.Ref<PickerSheetRef>;
  categories: readonly CategoryView[];
  onReorder: (categoryIds: string[]) => void;
};

/** The categories in a sheet of their own, each dragged by its grip into the order buyers see. */
function CategoriesOrder({ ref, categories, onReorder }: CategoriesOrderProps) {
  const t = useTranslations('eventSetup');
  const picker = useTranslations('picker');

  return (
    <PickerSheet doneLabel={picker('done')} ref={ref} title={t('orderCategories')}>
      <View className="px-5 pb-6">
        <Card className="p-0">
          <Sortable.Grid
            activeItemScale={1.02}
            columns={1}
            data={[...categories]}
            hapticsEnabled
            keyExtractor={(category) => category.id}
            onDragEnd={({ data, fromIndex, toIndex }) => {
              if (fromIndex !== toIndex) {
                onReorder(data.map(({ id }) => id));
              }
            }}
            renderItem={({ item, index }) => (
              <View className="bg-surface">
                {index > 0 && <Separator className="ml-12" />}
                <View className="min-h-12 flex-row items-center gap-3 px-4">
                  <Icon name="grip" size={16} tone="muted" />
                  <Text className="flex-1 text-base text-foreground" numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>
              </View>
            )}
            rowGap={0}
          />
        </Card>
        <Text className="px-1 pt-2 text-sm text-muted">{t('orderCategoriesHint')}</Text>
      </View>
    </PickerSheet>
  );
}

type StartersProps = Pick<TicketsScreenProps, 'onStarter' | 'onAddCategory'>;

/** No categories yet: a common set for a festival, a gig or a conference, or one's own. */
function Starters({ onStarter, onAddCategory }: StartersProps) {
  const t = useTranslations('tickets');

  return (
    <View className="gap-4">
      <EmptyState description={t('categoriesHint')} icon="ticket" title={t('noTickets')} />
      <Section title={t('howToSell')}>
        <ListCard inset="leading" look="inset">
          {(Object.keys(CATEGORY_STARTERS) as CategoryStarter[]).map((starter) => (
            <ListRow
              key={starter}
              leading={<IconTile name="add" />}
              onPress={() => {
                onStarter(starter);
              }}
              pressOpens="action"
              subtitle={CATEGORY_STARTERS[starter].join(', ')}
              subtitleLines={2}
              title={t(`starters.${starter}`)}
            />
          ))}
          <ListRow
            leading={<IconTile name="edit" />}
            onPress={onAddCategory}
            pressOpens="action"
            title={t('startFromScratch')}
          />
        </ListCard>
      </Section>
    </View>
  );
}

/**
 * An event's tickets (decision 1023), the web's board as lists a thumb can work: each category with
 * its tickets in the order buyers see them, how each stands, its price and what's left. A ticket
 * opens a menu to edit, copy, pause or make live, move or archive it; a category's own menu adds
 * a ticket, edits, moves or removes it. Who pays Mela's fee is said once, under it all.
 */
export function TicketsScreen(props: TicketsScreenProps) {
  const t = useTranslations('tickets');
  const words = useTranslations('eventSetup');
  const order = useRef<PickerSheetRef>(null);
  const { categories, tickets } = props;

  if (categories === undefined || tickets === undefined) {
    return (
      <SettingsPage>
        {props.failed ? (
          <ErrorState onRetry={props.onRetry} retry={words('retry')} title={words('failed')} />
        ) : (
          <RowsSkeleton rows={6} />
        )}
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      <HeaderActions
        more={
          categories.length > 1
            ? [
                {
                  label: words('orderCategories'),
                  icon: 'grip',
                  onPress: () => {
                    void order.current?.present();
                  },
                },
              ]
            : undefined
        }
        primary={{ label: t('addCategory'), icon: 'add', onPress: props.onAddCategory }}
      />
      {categories.length === 0 ? (
        <Starters onAddCategory={props.onAddCategory} onStarter={props.onStarter} />
      ) : (
        <>
          {categories.map((category) => (
            <CategoryPart
              category={category}
              key={category.id}
              menuOf={props.menuOf}
              onAddTicket={props.onAddTicket}
              onCategory={props.onCategory}
              onMoveTicket={props.onMoveTicket}
              onTicket={props.onTicket}
              tickets={tickets.filter(({ categoryId }) => categoryId === category.id)}
            />
          ))}
          <Text className="px-1 text-sm text-muted">{t(`feeNote.${props.feeMode}`)}</Text>
          <CategoriesOrder
            categories={categories}
            onReorder={props.onReorderCategories}
            ref={order}
          />
        </>
      )}
    </SettingsPage>
  );
}
