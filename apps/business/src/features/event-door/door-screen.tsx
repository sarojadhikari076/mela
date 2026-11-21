import type { CheckinStats, EventStaffList, GateView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card, Chip } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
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

/** How many are in, of how many the tickets admit, and by which gate, as the scanners sync. */
function Arrivals({ arrivals, gates, live }: ArrivalsProps) {
  const t = useTranslations('eventDoor');
  const share = arrivals.total === 0 ? 0 : Math.min(arrivals.arrived / arrivals.total, 1);

  return (
    <Card>
      <Card.Body className="gap-3">
        <LiveLine live={live} />
        {/* People, not tickets: a household's pass counts those it let in (decision 930). */}
        <Text
          accessibilityLiveRegion="polite"
          className="text-3xl font-semibold text-foreground tabular-nums"
        >
          {t('inOf', { admitted: arrivals.arrived, total: arrivals.total })}
        </Text>
        <View className="h-2 overflow-hidden rounded-full bg-default">
          <View className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
        </View>
        {gates.map(({ id, name }) => (
          <View accessible className="flex-row justify-between gap-3" key={id}>
            <Text className="flex-1 text-base text-foreground">{name}</Text>
            <Text className="text-base text-muted tabular-nums">
              {t('gateIn', {
                count: formatCount(
                  arrivals.byGate.find(({ gateId }) => gateId === id)?.admitted ?? 0,
                ),
              })}
            </Text>
          </View>
        ))}
      </Card.Body>
    </Card>
  );
}

type GatesProps = Pick<DoorScreenProps, 'tickets' | 'canManage' | 'onAddGate' | 'onGate'> & {
  gates: readonly GateView[];
};

/** Where people come in, and which tickets each gate lets through. */
function Gates({ gates, tickets, canManage, onAddGate, onGate }: GatesProps) {
  const t = useTranslations('eventDoor.gates');

  return (
    <Section
      action={
        canManage && (
          <Button onPress={onAddGate} size="sm" variant="secondary">
            {t('add')}
          </Button>
        )
      }
      description={t('description')}
      title={t('title')}
    >
      {gates.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} title={t('emptyTitle')} />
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

/** Who runs the event and who scans at it, with each door staff member's gates. */
function Team({ staff, gates, canChange, onAddPerson, onPerson }: TeamProps) {
  const t = useTranslations('eventDoor.team');
  const roles = useTranslations('roles');

  return (
    <Section
      action={
        <Button onPress={onAddPerson} size="sm" variant="secondary">
          {t('add')}
        </Button>
      }
      description={t('description')}
      title={t('title')}
    >
      {staff.items.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} title={t('emptyTitle')} />
      ) : (
        <RowList
          rows={staff.items.map((person) => ({
            key: person.userId,
            title: person.name,
            description: person.email,
            suffix: (
              <Chip color="default" size="sm" variant="soft">
                {person.role === 'door_staff'
                  ? namesOf(person.gateIds, gates, t('anyGate'))
                  : roles(person.role)}
              </Chip>
            ),
            accessibilityLabel: t('change', { name: person.name }),
            onPress: canChange(person)
              ? () => {
                  onPerson(person);
                }
              : undefined,
          }))}
        />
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
            <Notice status="warning" title={t('conflicts', { count: arrivals.conflicts })} />
          )}
          <Gates {...props} gates={gates} />
          {staff && <Team {...props} gates={gates} staff={staff} />}
        </>
      )}
    </RunningPage>
  );
}
