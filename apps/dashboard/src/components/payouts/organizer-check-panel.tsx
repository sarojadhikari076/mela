import { Chip, Paragraph } from '@heroui/react';
import type { OrganizerCheck, OrganizerCheckStatus } from '@mela/contracts';
import { getTranslations } from 'next-intl/server';

import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';

import { CheckDocuments } from './check-documents';
import { OrganizerCheckForm } from './organizer-check-form';
import { SubmitCheckButton } from './submit-check-button';

const COLORS: Record<
  OrganizerCheckStatus,
  'default' | 'accent' | 'warning' | 'success' | 'danger'
> = {
  DRAFT: 'default',
  SUBMITTED: 'accent',
  CHANGES_REQUESTED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
};

/** What staff asked for, when they sent the check back or refused it. */
type ReviewNoteProps = { note: string };

async function ReviewNote({ note }: ReviewNoteProps) {
  const t = await getTranslations('payoutCheck');

  if (note === '') {
    return null;
  }

  return (
    <div className="rounded-xl bg-warning-soft p-4">
      <Paragraph className="font-medium" size="sm">
        {t('reviewNote')}
      </Paragraph>
      <Paragraph size="sm">{note}</Paragraph>
    </div>
  );
}

/** For admins and finance, and once refused: the details without a form. */
type CheckFactsProps = { check: OrganizerCheck; canEdit: boolean };

async function CheckFacts({ check, canEdit }: CheckFactsProps) {
  const t = await getTranslations('payoutCheck');
  const or = (value: string) => (value === '' ? '—' : value);

  return (
    <dl className="flex flex-col gap-4">
      <Fact layout="beside" label={t('legalName')}>
        {or(check.legalName)}
      </Fact>
      <Fact layout="beside" label={t('pan')}>
        {or(check.panNumber)}
      </Fact>
      <Fact layout="beside" label={t('bankName')}>
        {or(check.bankName)}
      </Fact>
      <Fact layout="beside" label={t('accountNumber')}>
        {check.accountNumberLast4 === '' ? '—' : `••••${check.accountNumberLast4}`}
      </Fact>
      {!canEdit && (
        <Paragraph className="text-muted" size="sm">
          {t('ownerOnly')}
        </Paragraph>
      )}
    </dl>
  );
}

type SendSectionProps = { missing: number; organizationId: string };

async function SendSection({ missing, organizationId }: SendSectionProps) {
  const t = await getTranslations('payoutCheck');

  return (
    <div className="flex flex-col gap-2">
      {missing > 0 && (
        <Paragraph className="text-muted" size="sm">
          {t('stillNeeded', { count: missing })}
        </Paragraph>
      )}
      <SubmitCheckButton isReady={missing === 0} organizationId={organizationId} />
    </div>
  );
}

export type OrganizerCheckPanelProps = {
  organizationId: string;
  check: OrganizerCheck;
  canEdit: boolean;
};

/**
 * Before Mela pays rupees out, it checks who it is paying (decision 464). The owner fills this in
 * and sends it; admins and finance see where it stands, with the account named by its last four.
 */
export async function OrganizerCheckPanel({
  organizationId,
  check,
  canEdit,
}: OrganizerCheckPanelProps) {
  const t = await getTranslations('payoutCheck');
  const canSend = canEdit && (check.status === 'DRAFT' || check.status === 'CHANGES_REQUESTED');
  const isEditable = canEdit && check.status !== 'REJECTED';

  return (
    <Panel
      action={
        <Chip color={COLORS[check.status]} size="sm" variant="soft">
          {t(`status.${check.status}.label`)}
        </Chip>
      }
      description={t(`status.${check.status}.description`)}
      title={t('title')}
    >
      <div className="flex flex-col gap-6">
        {check.status !== 'APPROVED' && <ReviewNote note={check.reviewNote} />}

        {isEditable ? (
          <OrganizerCheckForm check={check} organizationId={organizationId} />
        ) : (
          <CheckFacts canEdit={canEdit} check={check} />
        )}

        <div className="flex flex-col gap-3">
          <Paragraph className="font-medium" size="sm">
            {t('documents.title')}
          </Paragraph>
          <CheckDocuments canEdit={isEditable} check={check} organizationId={organizationId} />
        </div>

        {canSend && <SendSection missing={check.missing.length} organizationId={organizationId} />}
      </div>
    </Panel>
  );
}
