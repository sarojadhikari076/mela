import type { CheckinStats, EventStaffList, GateView } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Notice } from '@mela/native/ui/notice';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SeeAll } from '@mela/native/ui/section';
import { Card, Chip, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { InitialsAvatar } from '../../shared/initials-avatar';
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
 * live as the scanners sync; and under it, how many came in by each gate.
 */
function Arrivals({ arrivals, gates, live }: ArrivalsProps) {
  const t = useTranslations('eventDoor');
  const share = arrivals.total === 0 ? 0 : Math.min(arrivals.arrived / arrivals.total, 1);
  const inOf = t('inOf', { admitted: arrivals.arrived, total: arrivals.total });

  return (
    <Card className="gap-4 p-5">
      <LiveLine live={live} />
      <View className="gap-3">
        {/* People, not tickets: a household's pass counts those it let in (decision 930). */}
        <Text
          accessibilityLiveRegion="polite"
          adjustsFontSizeToFit
          className="text-4xl font-bold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {inOf}
        </Text>
        <ProgressBar accessibilityLabel={inOf} value={share} />
      </View>
      {gates.length > 0 && (
        <View className="gap-3">
          {gates.map(({ id, name }, index) => (
            <Fragment key={id}>
              {index > 0 && <Separator />}
              <View accessible className="flex-row items-center justify-between gap-3">
                <Text className="flex-1 text-base text-foreground">{name}</Text>
                <Text className="text-base font-medium text-muted tabular-nums">
                  {t('gateIn', {
                    count: formatCount(
                      arrivals.byGate.find(({ gateId }) => gateId === id)?.admitted ?? 0,
                    ),
                  })}
                </Text>
              </View>
            </Fragment>
          ))}
        </View>
      )}
    </Card>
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
      description={t('description')}
      title={t('title')}
    >
      {gates.length === 0 ? (
        <EmptyLine hint={t('emptyHint')} icon="gate" title={t('emptyTitle')} />
      ) : (
        <RowList
          rows={gates.map((gate) => ({
            key: gate.id,
            icon: 'gate',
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

/** Who runs the event and who scans at it, each by their initials, door staff with their gates. */
function Team({ staff, gates, canChange, onAddPerson, onPerson }: TeamProps) {
  const t = useTranslations('eventDoor.team');
  const roles = useTranslations('roles');

  return (
    <Section
      action={<AddButton label={t('add')} onPress={onAddPerson} />}
      description={t('description')}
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
              subtitle={person.email}
              title={person.name}
              trailing={
                <Chip color="default" size="sm" variant="soft">
                  {person.role === 'door_staff'
                    ? namesOf(person.gateIds, gates, t('anyGate'))
                    : roles(person.role)}
                </Chip>
              }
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
