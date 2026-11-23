import type { CheckinStats, EventStaffList, GateView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { Notice } from '@mela/native/ui/notice';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SeeAll } from '@mela/native/ui/section';
import { cn } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { LiveLine } from '../../shared/live-line';
import { EmptyLine, RowList, Section } from '../../shared/row-list';
import { RunningPage } from '../../shared/running-page';
import type { LiveState } from '../../shared/use-live';

/** Something chosen by name, such as a ticket a gate lets through. */
export type Named = { id: string; name: string };

/** Someone on the event's team: the role is all that decides who may change them. */
export type TeamMember = EventStaffList['items'][number];

/** The names of the chosen ones, or what none means: every ticket, or any gate. */
function namesOf(ids: readonly string[], all: readonly Named[], none: string): string {
  const names = all.filter(({ id }) => ids.includes(id)).map(({ name }) => name);

  return names.length === 0 ? none : names.join(', ');
}

export type DoorScreenProps = {
  /** Undefined until the API has answered. */
  arrivals: CheckinStats | undefined;
  gates: GateView[] | undefined;
  /** Null for a role that can't change the door, which sees no team. */
  staff: EventStaffList | null | undefined;
  tickets: readonly Named[];
  live: LiveState;
  failed: boolean;
  onRetry: () => void;
  canManage: boolean;
  /** Whether this person's place on the event is the account's to change (doc 03). */
  canChange: (person: TeamMember) => boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onAddGate: () => void;
  onGate: (gate: GateView) => void;
  onAddPerson: () => void;
  onPerson: (person: TeamMember) => void;
};

type ArrivalsProps = { arrivals: CheckinStats; gates: readonly GateView[]; live: LiveState };

/**
 * How many are in, of how many the tickets admit, as the page's figure with a bar drawing to it,
 * live as the scanners sync (decision 1015); and under it, how many came in by each gate, a row
 * each.
 */
function Arrivals({ arrivals, gates, live }: ArrivalsProps) {
  const t = useTranslations('eventDoor');
  const share = arrivals.total === 0 ? 0 : Math.min(arrivals.arrived / arrivals.total, 1);
  // Before a ticket is sold there is nobody to let in, rather than "0 of 0".
  const isEmpty = arrivals.total === 0 && arrivals.arrived === 0;
  const inOf = isEmpty
    ? t('noneToAdmit')
    : t('inOf', { admitted: arrivals.arrived, total: arrivals.total });

  return (
    <View className="gap-4">
      <View className="gap-2">
        <LiveLine live={live} />
        {/* People, not tickets: a household's pass counts those it let in (decision 930). */}
        <Text
          accessibilityLiveRegion="polite"
          adjustsFontSizeToFit
          className={cn(
            'font-bold tabular-nums',
            isEmpty ? 'text-xl text-muted' : 'text-4xl text-foreground',
          )}
          numberOfLines={1}
        >
          {inOf}
        </Text>
        {!isEmpty && <ProgressBar accessibilityLabel={inOf} value={share} />}
      </View>
      {gates.length > 0 && (
        <ListCard>
          {gates.map(({ id, name }) => (
            <ListRow
              key={id}
              title={name}
              value={t('gateIn', {
                count: formatCount(
                  arrivals.byGate.find(({ gateId }) => gateId === id)?.admitted ?? 0,
                ),
              })}
            />
          ))}
        </ListCard>
      )}
    </View>
  );
}

type AddProps = { label: string; onPress: () => void };

/** A section's way to add one, beside its title. */
function AddButton({ label, onPress }: AddProps) {
  return <SeeAll icon="add" label={label} onPress={onPress} />;
}

type GatesProps = Pick<DoorScreenProps, 'tickets' | 'canManage' | 'onAddGate' | 'onGate'> & {
  gates: readonly GateView[];
};

/** Where people come in, and which tickets each gate lets through. */
function Gates({ gates, tickets, canManage, onAddGate, onGate }: GatesProps) {
  const t = useTranslations('eventDoor.gates');

  return (
    <Section
      action={canManage && <AddButton label={t('add')} onPress={onAddGate} />}
      // With none, the empty line says it already.
      footer={gates.length === 0 ? undefined : t('description')}
      title={t('title')}
    >
      {gates.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} icon="gate" title={t('emptyTitle')} />
      ) : (
        <RowList
          rows={gates.map((gate) => ({
            key: gate.id,
            title: gate.name,
            description: namesOf(gate.ticketTypeIds, tickets, t('everyTicket')),
            accessibilityLabel: t('edit', { name: gate.name }),
            onPress: canManage
              ? () => {
                  onGate(gate);
                }
              : undefined,
          }))}
        />
      )}
    </Section>
  );
}

type TeamProps = Pick<DoorScreenProps, 'canChange' | 'onAddPerson' | 'onPerson'> & {
  staff: EventStaffList;
  gates: readonly GateView[];
};

/** Who runs the event and who scans at it, each by their initials, door staff by their gates. */
function Team({ staff, gates, canChange, onAddPerson, onPerson }: TeamProps) {
  const t = useTranslations('eventDoor.team');
  const roles = useTranslations('roles');

  return (
    <Section
      action={<AddButton label={t('add')} onPress={onAddPerson} />}
      footer={t('description')}
      title={t('title')}
    >
      {staff.items.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} icon="team" title={t('emptyTitle')} />
      ) : (
        <ListCard inset="leading">
          {staff.items.map((person) => (
            <ListRow
              accessibilityLabel={t('change', { name: person.name })}
              key={person.userId}
              leading={<InitialsAvatar name={person.name} size="sm" />}
              onPress={
                canChange(person)
                  ? () => {
                      onPerson(person);
                    }
                  : undefined
              }
              // What they do here first, then how to reach them: one line, no chip (1015).
              subtitle={`${
                person.role === 'door_staff'
                  ? namesOf(person.gateIds, gates, t('anyGate'))
                  : roles(person.role)
              } · ${person.email}`}
              title={person.name}
            />
          ))}
        </ListCard>
      )}
    </Section>
  );
}

/**
 * An event's door from the office (doc 23's M5), the dashboard's Door page on a phone: how many
 * are in, live as the scanners sync, by gate; the gates and which tickets each lets through; and
 * who is on the event, each door staff member at their gates. Each changes in a sheet.
 */
export function DoorScreen(props: DoorScreenProps) {
  const t = useTranslations('eventDoor');
  const { arrivals, gates, staff } = props;

  return (
    <RunningPage
      failed={props.failed}
      isLoaded={arrivals !== undefined && gates !== undefined}
      isRefreshing={props.isRefreshing}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      words={{ failed: t('failed'), retry: t('retry') }}
    >
      {arrivals && gates && (
        <>
          <Arrivals arrivals={arrivals} gates={gates} live={props.live} />
          {arrivals.conflicts > 0 && (
            <Notice
              icon="alert"
              title={t('conflicts', { count: arrivals.conflicts })}
              tone="warning"
            />
          )}
          <Gates {...props} gates={gates} />
          {staff && <Team {...props} gates={gates} staff={staff} />}
        </>
      )}
    </RunningPage>
  );
}
