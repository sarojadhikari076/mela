'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Chip, Paragraph } from '@heroui/react';
import { platformAnnouncementsControllerEnd } from '@mela/api-client';
import type { PlatformAnnouncement } from '@mela/contracts';
import { formatCount, formatDateTime, HOME_TIME_ZONE } from '@mela/i18n';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import type { MultiSelectOption } from '../../shared/forms/form-multi-select-field';

import { AnnouncementForm } from './announcement-form';
import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

const LONDON = { timeZone: HOME_TIME_ZONE };

const STATE_LABELS = { SCHEDULED: 'Scheduled', SHOWING: 'Showing', ENDED: 'Ended' } as const;
const STATE_COLORS = { SCHEDULED: 'default', SHOWING: 'success', ENDED: 'default' } as const;
const SEVERITY_COLORS = { INFO: 'accent', WARNING: 'warning', CRITICAL: 'danger' } as const;

function audienceOf({ audience, currency, organizationIds }: PlatformAnnouncement): string {
  if (audience === 'CURRENCY') {
    return `Organisers selling in ${currency ?? ''}`;
  }

  return audience === 'ORGANIZATIONS'
    ? `${formatCount(organizationIds.length)} chosen organisations`
    : 'Every organiser';
}

export type AnnouncementsBoardProps = {
  announcements: PlatformAnnouncement[];
  organizations: readonly MultiSelectOption[];
  isAdmin: boolean;
};

/** Every notice to organisers, newest first, with who sees it and how many put it away. */
export function AnnouncementsBoard({
  announcements,
  organizations,
  isAdmin,
}: AnnouncementsBoardProps) {
  const done = useDone();
  const [isWriting, setIsWriting] = useState(false);
  const [ending, setEnding] = useState<PlatformAnnouncement | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {isAdmin && (
        <Button
          className="self-start"
          onPress={() => {
            setIsWriting(true);
          }}
        >
          <Plus aria-hidden />
          New notice
        </Button>
      )}
      {announcements.length === 0 ? (
        <Paragraph size="sm" className="text-muted">
          No notices yet.
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {announcements.map((notice) => (
            <li key={notice.id} className="flex flex-col gap-1 py-3 text-sm">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{notice.titleEn}</span>
                <Chip color={SEVERITY_COLORS[notice.severity]} size="sm" variant="soft">
                  {notice.severity.toLowerCase()}
                </Chip>
                <Chip color={STATE_COLORS[notice.state]} size="sm" variant="soft">
                  {STATE_LABELS[notice.state]}
                </Chip>
                {isAdmin && notice.state !== 'ENDED' && (
                  <Button
                    className="ml-auto"
                    size="sm"
                    variant="tertiary"
                    onPress={() => {
                      setEnding(notice);
                    }}
                  >
                    End now
                  </Button>
                )}
              </span>
              <span>{notice.bodyEn}</span>
              <span className="text-xs text-muted">
                {audienceOf(notice)} · {formatDateTime(notice.startsAt, LONDON)} until{' '}
                {formatDateTime(notice.endsAt, LONDON)} · put away by{' '}
                {formatCount(notice.dismissals)} · {notice.createdByName}
              </span>
            </li>
          ))}
        </ul>
      )}
      {isWriting && (
        <AnnouncementForm
          organizations={organizations}
          onClose={() => {
            setIsWriting(false);
          }}
        />
      )}
      {ending && (
        <ReasonDialog
          body="It comes off every dashboard at once."
          confirm="End now"
          title={`End “${ending.titleEn}”?`}
          onClose={() => {
            setEnding(null);
          }}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformAnnouncementsControllerEnd({
                client: browserApi,
                path: { id: ending.id },
                body: { reason },
              }),
            );

            if (!failure) {
              done(`“${ending.titleEn}” has ended`);
            }

            return failure;
          }}
        />
      )}
    </div>
  );
}
