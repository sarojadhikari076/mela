import { zodResolver } from '@hookform/resolvers/zod';
import {
  ORGANIZATION_ROLE_LABELS,
  platformNoteInputSchema,
  type PlatformEvent,
  type PlatformOrganizationDetail,
} from '@mela/contracts';
import { formatCount, formatDate, formatMoney, PAYOUT_LABELS } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Notice as StateNotice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button } from 'heroui-native';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Choice } from '../../shared/choice';
import { FormField, Notice } from '../../shared/form-parts';
import { SettingsPage } from '../../shared/settings-page';

import { EventLine } from './console-lists';
import { HistoryList } from './history-list';

export const ORGANISATION_TABS = ['terms', 'events', 'team', 'notes', 'history'] as const;

export type OrganisationTab = (typeof ORGANISATION_TABS)[number];

const TAB_LABELS: Record<OrganisationTab, string> = {
  terms: 'Terms',
  events: 'Events',
  team: 'Team',
  notes: 'Notes',
  history: 'History',
};

export type OrganisationPageProps = {
  detail: PlatformOrganizationDetail;
  tab: OrganisationTab;
  onTab: (tab: OrganisationTab) => void;
  /** The Terms tab, which reads the organisation's policy on its own. */
  terms: ReactNode;
  isAdmin: boolean;
  onEvent: (event: PlatformEvent) => void;
  onMember: (userId: string) => void;
  /** Null once added, else why not. */
  onNote: (body: string) => Promise<string | null>;
  onSuspend: () => void;
  onReinstate: () => void;
};

/** A sum in each currency it sells in, most orders first, as the dashboard writes it. */
const amounts = (values: PlatformOrganizationDetail['organization']['gross']) =>
  values.length === 0 ? '—' : values.map((value) => formatMoney(value)).join(' · ');

/** What it has sold, what Mela earned, its events on sale and how it's paid out. */
function Figures({ detail }: Pick<OrganisationPageProps, 'detail'>) {
  const { organization } = detail;

  return (
    <ListCard look="inset">
      <ListRow
        title="Buyers paid"
        value={amounts(organization.gross)}
        valueDetail={`${formatCount(organization.orders)} orders`}
      />
      <ListRow title="Our fees" value={amounts(organization.platformFee)} />
      <ListRow
        title="Events on sale"
        value={formatCount(organization.publishedEventCount)}
        valueDetail={`${formatCount(organization.eventCount)} in all`}
      />
      <ListRow
        title="Payouts"
        value={PAYOUT_LABELS[organization.payouts]}
        valueDetail={
          organization.vatNumber === null ? 'Not VAT registered' : `VAT ${organization.vatNumber}`
        }
      />
    </ListCard>
  );
}

type NoteFormProps = { onNote: OrganisationPageProps['onNote'] };

/** A note only Mela's staff see, kept with the organisation. */
function NoteForm({ onNote }: NoteFormProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(platformNoteInputSchema),
    defaultValues: { body: '' },
  });
  const add = handleSubmit(async ({ body }) => {
    setProblem(null);

    const answer = await onNote(body);

    if (answer === null) {
      reset();
    } else {
      setProblem(answer);
    }
  });

  return (
    <View className="gap-3">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField control={control} kind="paragraph" label="Add a note" name="body" />
      <Button
        className="self-start"
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void add();
        }}
        size="sm"
        variant="secondary"
      >
        Add note
      </Button>
    </View>
  );
}

/** The tab chosen: its events, its team, staff's notes, or what staff changed. */
function TabBody(props: OrganisationPageProps) {
  const { detail } = props;

  switch (props.tab) {
    case 'terms':
      return props.terms;
    case 'events':
      return (
        <ListCard look="inset">
          {detail.events.length === 0 ? (
            <ListRow title="No events yet" />
          ) : (
            detail.events.map((event) => (
              <EventLine event={event} key={event.id} onOpen={props.onEvent} />
            ))
          )}
        </ListCard>
      );
    case 'team':
      return (
        <ListCard look="inset">
          {detail.members.map((member) => (
            <ListRow
              key={member.userId}
              onPress={() => {
                props.onMember(member.userId);
              }}
              subtitle={member.email}
              title={member.name}
              value={ORGANIZATION_ROLE_LABELS[member.role]}
              valueDetail={member.twoFactorEnabled ? undefined : 'No two-step'}
            />
          ))}
        </ListCard>
      );
    case 'notes':
      return (
        <Section footer="Only Mela’s staff see these." title="Support notes">
          <View className="gap-4">
            {props.isAdmin && <NoteForm onNote={props.onNote} />}
            {detail.notes.length > 0 && (
              <ListCard look="inset">
                {detail.notes.map((note) => (
                  <View className="gap-1 px-4 py-3" key={note.id}>
                    <Text className="text-[15px] text-foreground">{note.body}</Text>
                    <Text className="text-xs text-muted">
                      {`${note.authorName}, ${formatDate(note.createdAt)}`}
                    </Text>
                  </View>
                ))}
              </ListCard>
            )}
          </View>
        </Section>
      );
    case 'history':
      return <HistoryList entries={detail.history} />;
  }
}

/**
 * One organisation in the console (decision 1031), the dashboard's on a phone: its name and when
 * it joined, a suspension said first, its figures, then one concern at a time (terms, events,
 * team, notes, history), and for an admin, suspending or reinstating it.
 */
export function OrganisationPage(props: OrganisationPageProps) {
  const { organization } = props.detail;
  const isSuspended = organization.suspendedAt !== null;

  return (
    <SettingsPage>
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
          {organization.name}
        </Text>
        <Text className="text-[13px] text-muted">
          {`${organization.slug} · joined ${formatDate(organization.createdAt)}`}
        </Text>
      </View>
      {isSuspended && (
        <StateNotice
          description={`“${organization.suspendedReason ?? ''}” Nothing sells, and the team can only read, refund and scan.`}
          icon="alert"
          title={`Suspended on ${formatDate(organization.suspendedAt ?? '')}`}
          tone="danger"
        />
      )}
      <Figures detail={props.detail} />
      <Choice
        label="Show"
        onChange={props.onTab}
        options={ORGANISATION_TABS.map((value) => ({ value, label: TAB_LABELS[value] }))}
        value={props.tab}
      />
      <TabBody {...props} />
      {props.isAdmin && (
        <Button
          onPress={isSuspended ? props.onReinstate : props.onSuspend}
          variant={isSuspended ? 'secondary' : 'danger-soft'}
        >
          {isSuspended ? 'Reinstate' : 'Suspend'}
        </Button>
      )}
    </SettingsPage>
  );
}
