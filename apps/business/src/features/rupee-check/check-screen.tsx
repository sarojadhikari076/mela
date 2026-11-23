import type {
  OrganizerCheck,
  OrganizerCheckStatus,
  OrganizerKind,
  SaveOrganizerCheck,
  VerificationDocumentKind,
} from '@mela/contracts';
import { formatDayMonthIn } from '@mela/i18n';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { Button, Spinner } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';

import { CheckForm } from './check-form';

/** Each organiser's kind needs its own three documents. */
const NEEDED: Record<OrganizerKind, readonly VerificationDocumentKind[]> = {
  INDIVIDUAL: ['IDENTITY', 'PAN_CERTIFICATE', 'BANK_PROOF'],
  COMPANY: ['COMPANY_REGISTRATION', 'PAN_CERTIFICATE', 'BANK_PROOF'],
};

/** The notice's colour for where the check stands: done green, refused red, the rest amber. */
const NOTICE = {
  DRAFT: 'warning',
  SUBMITTED: 'warning',
  CHANGES_REQUESTED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
} as const satisfies Record<OrganizerCheckStatus, 'success' | 'warning' | 'danger'>;

export type CheckScreenProps = {
  check: OrganizerCheck;
  /** The owner, who alone fills it in and sends it. */
  canEdit: boolean;
  timeZone: string;
  /** The document being added, while it uploads. */
  uploading: VerificationDocumentKind | null;
  onSave: (input: SaveOrganizerCheck) => Promise<{ saved: OrganizerCheck } | { problem: string }>;
  onAddDocument: (kind: VerificationDocumentKind) => void;
  isSending: boolean;
  onSend: () => void;
};

type DocumentsProps = Pick<
  CheckScreenProps,
  'check' | 'timeZone' | 'uploading' | 'onAddDocument'
> & {
  isEditable: boolean;
};

/** One row for each document the organiser's kind needs: added and when, or what to send. */
function Documents({ check, timeZone, uploading, isEditable, onAddDocument }: DocumentsProps) {
  const t = useTranslations('payoutCheck.documents');
  const language = useLocale();

  return (
    <Section title={t('title')}>
      <ListCard inset="leading" look="inset">
        {NEEDED[check.kind].map((kind) => {
          const document = check.documents.find((each) => each.kind === kind);

          return (
            <ListRow
              key={kind}
              leading={<IconTile name="document" tone={document ? 'success' : 'neutral'} />}
              onPress={
                isEditable && uploading === null
                  ? () => {
                      onAddDocument(kind);
                    }
                  : undefined
              }
              pressOpens="action"
              subtitle={
                document
                  ? t('uploaded', {
                      file: document.fileName,
                      date: formatDayMonthIn(document.uploadedAt, { timeZone, language }),
                    })
                  : t(`hints.${kind}`)
              }
              subtitleLines={2}
              title={t(`kinds.${kind}`)}
              titleLines={2}
              trailing={
                uploading === kind ? (
                  <Spinner size="sm" />
                ) : isEditable ? (
                  <Icon name="add" size={17} tone="accent" />
                ) : undefined
              }
            />
          );
        })}
      </ListCard>
    </Section>
  );
}

/** The details as they stand, for whoever can't change them, the account named by its last four. */
type FactsProps = { check: OrganizerCheck };

function Facts({ check }: FactsProps) {
  const t = useTranslations('payoutCheck');
  const or = (value: string) => (value === '' ? '—' : value);

  return (
    <Section footer={t('ownerOnly')} title={t('whoYouAre')}>
      <ListCard look="inset">
        <ListRow title={t('legalName')} value={or(check.legalName)} />
        <ListRow title={t('pan')} value={or(check.panNumber)} />
        <ListRow title={t('bankName')} value={or(check.bankName)} />
        <ListRow
          title={t('accountNumber')}
          value={check.accountNumberLast4 === '' ? '—' : `••••${check.accountNumberLast4}`}
        />
      </ListCard>
    </Section>
  );
}

/**
 * Settings › Organisation › Payments › Identity and bank account (decision 1027, as the dashboard's
 * 464): before Mela pays rupees out, it checks who it is paying. The owner fills it in, adds the
 * three documents their kind needs from Files, and sends it; admins and finance see where it stands.
 */
export function CheckScreen(props: CheckScreenProps) {
  const t = useTranslations('payoutCheck');
  const { check, canEdit } = props;
  const isEditable = canEdit && check.status !== 'REJECTED';
  const canSend = canEdit && (check.status === 'DRAFT' || check.status === 'CHANGES_REQUESTED');

  return (
    <SettingsPage>
      <Notice status={NOTICE[check.status]} title={t(`status.${check.status}.label`)}>
        {[
          t(`status.${check.status}.description`),
          check.status !== 'APPROVED' && check.reviewNote !== ''
            ? `${t('reviewNote')}: ${check.reviewNote}`
            : '',
        ]
          .filter((line) => line !== '')
          .join('\n')}
      </Notice>
      {isEditable ? <CheckForm check={check} onSave={props.onSave} /> : <Facts check={check} />}
      <Documents {...props} isEditable={isEditable} />
      {canSend && (
        <View className="gap-2">
          <Button isDisabled={check.missing.length > 0 || props.isSending} onPress={props.onSend}>
            {t('send')}
          </Button>
          {check.missing.length > 0 && (
            <Notice status="warning" title={t('stillNeeded', { count: check.missing.length })} />
          )}
        </View>
      )}
    </SettingsPage>
  );
}
