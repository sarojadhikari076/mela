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
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { Button, Chip, PressableFeedback } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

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
};

/**
 * How a ticket's sales stand, as the chip the event's own state wears (decision 1015): on sale
 * green, held back amber, sold out red, the rest grey.
 */
const STATE_COLORS = {
  ON_SALE: 'success',
  PAUSED: 'warning',
  WAITING_FOR_RELEASE: 'warning',
  SCHEDULED: 'warning',
  SOLD_OUT: 'danger',
  DRAFT: 'default',
  ARCHIVED: 'default',
  READY: 'default',
  ENDED: 'default',
} as const satisfies Record<
  TicketTypeView['salesState'],
  'success' | 'warning' | 'danger' | 'default'
>;

type TicketLineProps = { ticket: TicketTypeView; onOpen: (ticket: TicketTypeView) => void };

/** One ticket: its price and how many are left under its name, and how it stands at its end. */
function TicketLine({ ticket, onOpen }: TicketLineProps) {
  const t = useTranslations('tickets.card');
  const states = useTranslations('ticketLabels.salesState');
  const words = useTranslations('eventSetup');

  return (
    <ListRow
      onPress={() => {
        onOpen(ticket);
      }}
      pressOpens="menu"
      subtitle={[
        ticket.kind === 'FREE' ? t('free') : formatMoney(ticket.price),
        ticket.saleMode === 'ADD_ON' ? t('addOn') : null,
        words('left', { available: ticket.stock.available, capacity: ticket.stock.capacity }),
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      title={ticket.name}
      trailing={
        <Chip color={STATE_COLORS[ticket.salesState]} size="sm" variant="soft">
          {states(ticket.salesState)}
        </Chip>
      }
    />
  );
}

type CategoryPartProps = Pick<TicketsScreenProps, 'onCategory' | 'onAddTicket' | 'onTicket'> & {
  category: CategoryView;
  tickets: readonly TicketTypeView[];
};

/** A category's heading with its menu, its tickets in order, and a row to add one. */
function CategoryPart({ category, tickets, onCategory, onAddTicket, onTicket }: CategoryPartProps) {
  const t = useTranslations('tickets.column');
  const words = useTranslations('eventSetup');

  return (
    <Section
      action={
        <PressableFeedback
          accessibilityLabel={words('categoryActions', { name: category.name })}
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => {
            onCategory(category);
          }}
        >
          <Icon name="more" size={20} tone="muted" />
        </PressableFeedback>
      }
      title={category.name}
    >
      <ListCard inset="leading" look="inset">
        {tickets.map((ticket) => (
          <TicketLine key={ticket.id} onOpen={onTicket} ticket={ticket} />
        ))}
        <ListRow
          leading={<IconTile name="add" />}
          onPress={() => {
            onAddTicket(category.id);
          }}
          pressOpens="action"
          title={t('addTicket')}
        />
      </ListCard>
    </Section>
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
      {categories.length === 0 ? (
        <Starters onAddCategory={props.onAddCategory} onStarter={props.onStarter} />
      ) : (
        <>
          {categories.map((category) => (
            <CategoryPart
              category={category}
              key={category.id}
              onAddTicket={props.onAddTicket}
              onCategory={props.onCategory}
              onTicket={props.onTicket}
              tickets={tickets.filter(({ categoryId }) => categoryId === category.id)}
            />
          ))}
          <Button onPress={props.onAddCategory} variant="secondary">
            <Icon name="add" size={17} tone="accent-soft-foreground" />
            <Button.Label>{t('addCategory')}</Button.Label>
          </Button>
          <Text className="text-[13px] text-muted">{t(`feeNote.${props.feeMode}`)}</Text>
        </>
      )}
    </SettingsPage>
  );
}
