import { OPTION_GROUP_PRESETS, type OptionGroupView, type TicketTypeView } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowMenu } from '@mela/native/ui/row-actions';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useTranslations } from 'use-intl';

import { HeaderActions } from '../../shared/header-actions';

/** Each preset's words, in the order `OPTION_GROUP_PRESETS` lists them. */
const PRESET_WORDS = ['tshirt', 'access', 'dietary', 'vehicle'] as const;

export type OptionPreset = (typeof OPTION_GROUP_PRESETS)[number];

export type OptionsScreenProps = {
  /** Undefined until the API has answered. */
  groups: readonly OptionGroupView[] | undefined;
  tickets: readonly TicketTypeView[];
  failed: boolean;
  onRetry: () => void;
  onAdd: () => void;
  onPreset: (preset: OptionPreset) => void;
  /** Opens what can be done to it: edit or remove. */
  onOpen: (group: OptionGroupView) => void;
  /** Its long-press menu: the same edit and remove that opening it offers (decision 1082). */
  menuOf: (group: OptionGroupView) => RowMenu;
};

type GroupLineProps = Pick<OptionsScreenProps, 'tickets' | 'onOpen' | 'menuOf'> & {
  group: OptionGroupView;
};

/** One option: how it's answered and how often, health data if so, and the tickets that ask it. */
function GroupLine({ group, tickets, onOpen, menuOf }: GroupLineProps) {
  const t = useTranslations('options.row');
  const labels = useTranslations('ticketLabels');
  const names = tickets
    .filter(({ id }) => group.ticketTypeIds.includes(id))
    .map(({ name }) => name);

  return (
    <ListRow
      accessibilityLabel={t('actions', { name: group.name })}
      menu={menuOf(group)}
      onPress={() => {
        onOpen(group);
      }}
      pressOpens="menu"
      subtitle={[
        labels(`optionTypeBadge.${group.type}`),
        labels(`optionScopeBadge.${group.scope}`),
        group.isSensitive ? t('healthData') : null,
        names.length === 0 ? t('notOnTicket') : t('onTickets', { names: names.join(', ') }),
      ]
        .filter((part) => part !== null)
        .join(' · ')}
      subtitleLines={2}
      title={group.name}
    />
  );
}

/**
 * An event's options (decision 1023), the questions buyers answer such as T-shirt size: each with
 * how it's answered and the tickets that ask it, opened to edit or remove. With none yet, a common
 * one to start from, as on the web. Adding one is the "+" in the page's bar (decision 1080).
 */
export function OptionsScreen(props: OptionsScreenProps) {
  const t = useTranslations('options');
  const words = useTranslations('eventSetup');
  const { groups } = props;

  if (groups === undefined) {
    return (
      <SettingsPage>
        {props.failed ? (
          <ErrorState onRetry={props.onRetry} retry={words('retry')} title={words('failed')} />
        ) : (
          <RowsSkeleton rows={4} />
        )}
      </SettingsPage>
    );
  }

  if (groups.length === 0) {
    return (
      <SettingsPage>
        <EmptyState description={t('startHint')} icon="options" title={t('noOptions')} />
        <Section title={words('starters')}>
          <ListCard inset="leading" look="inset">
            {OPTION_GROUP_PRESETS.map((preset, index) => (
              <ListRow
                key={preset.name}
                leading={<IconTile name="add" />}
                onPress={() => {
                  props.onPreset(preset);
                }}
                pressOpens="action"
                title={t(`presets.${PRESET_WORDS[index] ?? 'tshirt'}`)}
              />
            ))}
            <ListRow
              leading={<IconTile name="edit" />}
              onPress={props.onAdd}
              pressOpens="action"
              title={t('startFromScratch')}
            />
          </ListCard>
        </Section>
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      <HeaderActions primary={{ label: t('addOption'), icon: 'add', onPress: props.onAdd }} />
      <ListCard look="inset">
        {groups.map((group) => (
          <GroupLine
            group={group}
            key={group.id}
            menuOf={props.menuOf}
            onOpen={props.onOpen}
            tickets={props.tickets}
          />
        ))}
      </ListCard>
    </SettingsPage>
  );
}
