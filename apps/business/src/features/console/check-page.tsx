import type { StaffOrganizerCheck } from '@mela/contracts';
import { CHECK_DOCUMENT_LABELS, CHECK_STATUS_LABELS, formatDate } from '@mela/i18n';
import { phoneText } from '@mela/native/phone-text';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { Button, Chip } from 'heroui-native';
import { View } from 'react-native';

import type { ConsoleAction } from './console-actions';

export type CheckPageProps = {
  check: StaffOrganizerCheck;
  isAdmin: boolean;
  /** The full account number, once an admin has opened it; it's logged. */
  accountNumber: string | null;
  onReveal: () => void;
  onDocument: (url: string) => void;
  onDecide: (action: ConsoleAction) => void;
};

const or = (value: string) => (value === '' ? '—' : value);

const STATUS_COLORS = {
  DRAFT: 'default',
  SUBMITTED: 'warning',
  CHANGES_REQUESTED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const;

/** Who they are, as they told Mela. */
function WhoTheyAre({ check }: Pick<CheckPageProps, 'check'>) {
  return (
    <Section title="Who they are">
      <ListCard look="inset">
        <ListRow title="Organisation" value={check.organization.name} />
        <ListRow title="Kind" value={check.kind === 'COMPANY' ? 'Company' : 'Person'} />
        <ListRow title="Legal name" value={or(check.legalName)} />
        <ListRow title="PAN" value={or(check.panNumber)} />
        {check.kind === 'COMPANY' && (
          <ListRow title="Registration" value={or(check.registrationNumber)} />
        )}
        <ListRow subtitle={or(check.address)} subtitleLines={2} title="Address" />
        <ListRow title="Mobile" value={check.phone === '' ? '—' : phoneText(check.phone)} />
      </ListCard>
    </Section>
  );
}

/** Where Mela would pay them. Only an admin opens the full number, and opening it is logged. */
function WhereMelaPays(props: Omit<CheckPageProps, 'onDocument' | 'onDecide'>) {
  const { check } = props;

  return (
    <Section
      footer="The holder must be the same person or company as above. Opening the number is logged."
      title="Where Mela pays them"
    >
      <ListCard look="inset">
        <ListRow
          subtitle={or([check.bankName, check.bankBranch].filter(Boolean).join(', '))}
          subtitleLines={2}
          title="Bank"
        />
        <ListRow title="Account holder" value={or(check.accountName)} />
        <ListRow
          onPress={props.isAdmin && props.accountNumber === null ? props.onReveal : undefined}
          pressOpens="action"
          title="Account number"
          value={props.accountNumber ?? `••••${check.accountNumberLast4}`}
          valueDetail={props.isAdmin && props.accountNumber === null ? 'Tap to open' : undefined}
        />
      </ListCard>
    </Section>
  );
}

/** Each document behind a link that works for five minutes (decision 464). */
function Documents({ check, onDocument }: Pick<CheckPageProps, 'check' | 'onDocument'>) {
  return (
    <Section footer="Each link works for five minutes." title="Documents">
      <ListCard inset="leading" look="inset">
        {check.documents.length === 0 ? (
          <ListRow title="No documents yet" />
        ) : (
          check.documents.map((document) => (
            <ListRow
              key={document.id}
              leading={<IconTile name="document" />}
              onPress={() => {
                onDocument(document.url);
              }}
              pressOpens="browser"
              subtitle={`${document.fileName} · ${formatDate(document.uploadedAt)}`}
              title={CHECK_DOCUMENT_LABELS[document.kind]}
            />
          ))
        )}
      </ListCard>
    </Section>
  );
}

/**
 * One organiser's check in the console (decision 1029), the dashboard's on a phone: who they are,
 * where Mela pays them, their documents, the last note to them, and for an admin, while it waits,
 * the decision: approve, ask for changes, or refuse.
 */
export function CheckPage(props: CheckPageProps) {
  const { check } = props;
  const isWaiting = check.status === 'SUBMITTED';

  return (
    <SettingsPage>
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
          {check.legalName === '' ? check.organization.name : check.legalName}
        </Text>
        <View className="flex-row items-center gap-2">
          <Chip color={STATUS_COLORS[check.status]} size="sm" variant="soft">
            {CHECK_STATUS_LABELS[check.status]}
          </Chip>
          {check.submittedAt !== null && (
            <Text className="text-[13px] text-muted">{`Sent ${formatDate(check.submittedAt)}`}</Text>
          )}
        </View>
      </View>
      <WhoTheyAre check={check} />
      <WhereMelaPays {...props} />
      <Documents check={check} onDocument={props.onDocument} />
      {check.reviewNote !== '' && (
        <Section title="Last note to the organiser">
          <Text className="px-1 text-[15px] text-foreground">{check.reviewNote}</Text>
        </Section>
      )}
      {props.isAdmin && isWaiting && (
        <View className="gap-3">
          <Button
            onPress={() => {
              props.onDecide('checkApprove');
            }}
          >
            Approve
          </Button>
          <Button
            onPress={() => {
              props.onDecide('checkChanges');
            }}
            variant="secondary"
          >
            Ask for changes
          </Button>
          <Button
            onPress={() => {
              props.onDecide('checkReject');
            }}
            variant="danger-soft"
          >
            Refuse
          </Button>
        </View>
      )}
    </SettingsPage>
  );
}
