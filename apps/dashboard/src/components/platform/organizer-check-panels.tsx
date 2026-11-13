import { Paragraph } from '@heroui/react';
import type { StaffOrganizerCheck } from '@mela/contracts';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';

import { CHECK_DOCUMENT_LABELS } from '../../lib/labels/platform-labels';
import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';

import { RevealAccount } from './organizer-check-actions';

const LONDON = { timeZone: HOME_TIME_ZONE };

export type CheckBankPanelProps = { check: StaffOrganizerCheck; isAdmin: boolean };

/** Where Mela would pay the organiser. Only an admin opens the full number, and it is logged. */
export function CheckBankPanel({ check, isAdmin }: CheckBankPanelProps) {
  return (
    <Panel title="Where Mela pays them">
      <dl className="flex flex-col gap-4">
        <Fact layout="beside" label="Bank">
          {[check.bankName, check.bankBranch].filter(Boolean).join(', ')}
        </Fact>
        <Fact layout="beside" label="Account holder">
          {check.accountName}
        </Fact>
        <Fact layout="beside" label="Account number">
          {isAdmin ? (
            <RevealAccount
              last4={check.accountNumberLast4}
              organizationId={check.organization.id}
            />
          ) : (
            `••••${check.accountNumberLast4}`
          )}
        </Fact>
      </dl>
      <Paragraph className="text-muted" size="xs">
        The holder must be the same person or company as above. Opening the number is logged.
      </Paragraph>
    </Panel>
  );
}

export type CheckDocumentsPanelProps = { check: StaffOrganizerCheck };

/** Each document behind a link that works for five minutes (decision 464). */
export function CheckDocumentsPanel({ check }: CheckDocumentsPanelProps) {
  const when = (value: string) => formatDateTime(value, LONDON);

  return (
    <Panel
      description="Each link works for five minutes and is not logged in the browser's history."
      title="Documents"
    >
      <ul className="flex flex-col divide-y divide-separator">
        {check.documents.length === 0 && (
          <li className="py-3 text-sm text-muted">No documents yet.</li>
        )}
        {check.documents.map((document) => (
          <li key={document.id} className="flex items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{CHECK_DOCUMENT_LABELS[document.kind]}</span>
              <span className="text-xs text-muted">
                {document.fileName} · {when(document.uploadedAt)}
              </span>
            </span>
            <a
              className="shrink-0 text-sm font-medium hover:underline"
              href={document.url}
              referrerPolicy="no-referrer"
              rel="noreferrer noopener"
              target="_blank"
            >
              Open
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
