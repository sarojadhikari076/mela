import { Calendar, ClockArrowRotateLeft, Comment, Persons, Sliders } from '@gravity-ui/icons';
import { Alert, Chip, Paragraph } from '@heroui/react';
import { ORGANIZATION_ROLE_LABELS } from '@mela/contracts';
import {
  HOME_TIME_ZONE,
  formatCount,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatPlural,
} from '@mela/i18n';
import type { Metadata, Route } from 'next';
import NextLink from 'next/link';

import { NoteForm, OrganizationActions } from '../../../../../components/platform/platform-actions';
import { AuditSentence } from '../../../../../components/platform/platform-audit-table';
import { PlatformEventsList } from '../../../../../components/platform/platform-events-list';
import { PolicyPanel } from '../../../../../components/platform/policy-panel';
import { ViewAsOrganiser } from '../../../../../components/platform/view-as-organiser';
import { formatAmounts } from '../../../../../lib/amounts';
import { PAYOUT_LABELS } from '../../../../../lib/labels/platform-labels';
import {
  getPlatformOrganization,
  getPlatformOrganizationPolicy,
} from '../../../../../lib/server/platform';
import { getCurrentUser } from '../../../../../lib/server/session';
import { Kpi, KpiGroup } from '../../../../../shared/charts/kpi';
import { Panel } from '../../../../../shared/panel';
import { PageHeader } from '../../../../../shared/shell/page-header';
import { UrlTabs } from '../../../../../shared/url-tabs';

export const metadata: Metadata = { title: 'Organisation · Platform · Mela' };

const LONDON = { timeZone: HOME_TIME_ZONE };
const TAB_ICON = 'size-4';

export type PlatformOrganizationPageProps = {
  params: Promise<{ id: string }>;
};

export default async function PlatformOrganizationPage({ params }: PlatformOrganizationPageProps) {
  const { id } = await params;
  const [detail, described, user] = await Promise.all([
    getPlatformOrganization(id),
    getPlatformOrganizationPolicy(id),
    getCurrentUser(),
  ]);
  const { organization, members, events, notes, history } = detail;
  const isAdmin = user?.platformRole === 'ADMIN';

  // One concern on screen at a time, as an event's own pages are: the five ran to a dozen screens
  // on a phone, with the history under everything else.
  const tabs = [
    {
      id: 'terms',
      label: 'Terms',
      icon: <Sliders aria-hidden className={TAB_ICON} />,
      content: (
        <Panel
          description="Trust level, fees and payouts. A fee change reaches new checkouts only."
          title="Terms with Mela"
        >
          <PolicyPanel
            currency={organization.currency}
            described={described}
            isAdmin={isAdmin}
            organizationId={organization.id}
            organizationName={organization.name}
          />
        </Panel>
      ),
    },
    {
      id: 'events',
      label: 'Events',
      icon: <Calendar aria-hidden className={TAB_ICON} />,
      content: (
        <Panel description={`${formatCount(events.length)} shown, newest first`} title="Events">
          <PlatformEventsList
            canAct={isAdmin}
            events={events.map((event) => ({
              ...event,
              when: formatLongDate(event.startsAt, LONDON),
            }))}
            webUrl={process.env.WEB_URL ?? ''}
          />
        </Panel>
      ),
    },
    {
      id: 'team',
      label: 'Team',
      icon: <Persons aria-hidden className={TAB_ICON} />,
      content: (
        <Panel description={formatPlural(members.length, 'person', 'people')} title="Team">
          <ul className="flex flex-col divide-y divide-separator">
            {members.map((member) => (
              <li key={member.userId} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 flex-1 flex-col">
                  <NextLink
                    className="truncate font-medium hover:underline"
                    href={`/platform/users/${member.userId}` as Route}
                  >
                    {member.name}
                  </NextLink>
                  <span className="truncate text-xs text-muted">{member.email}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <Chip size="sm" variant="soft">
                    {ORGANIZATION_ROLE_LABELS[member.role]}
                  </Chip>
                  {!member.twoFactorEnabled && (
                    <span className="text-xs text-muted">No two-step</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ),
    },
    {
      id: 'notes',
      label: 'Notes',
      icon: <Comment aria-hidden className={TAB_ICON} />,
      content: (
        <Panel description="Only Mela staff see these" title="Support notes">
          <div className="flex flex-col gap-4">
            <NoteForm organizationId={organization.id} />
            {notes.length > 0 && (
              <ul className="flex flex-col gap-3">
                {notes.map((note) => (
                  <li
                    key={note.id}
                    className="flex flex-col gap-0.5 border-l-2 border-separator pl-3 text-sm"
                  >
                    <span className="whitespace-pre-wrap">{note.body}</span>
                    <span className="text-xs text-muted">
                      {note.authorName}, {formatDateTime(note.createdAt, LONDON)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      ),
    },
    {
      id: 'history',
      label: 'History',
      icon: <ClockArrowRotateLeft aria-hidden className={TAB_ICON} />,
      content: (
        <Panel description="What Mela staff changed here, and on its events" title="History">
          {history.length === 0 ? (
            <Paragraph size="sm" className="text-muted">
              Nothing yet.
            </Paragraph>
          ) : (
            <ul className="flex flex-col divide-y divide-separator">
              {history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
                >
                  <AuditSentence entry={entry} />
                  <span className="text-xs text-muted">
                    {entry.actorName}, {formatDateTime(entry.createdAt, LONDON)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap gap-2">
            <ViewAsOrganiser id={organization.id} name={organization.name} />
            {isAdmin && (
              <OrganizationActions
                id={organization.id}
                isSuspended={organization.suspendedAt !== null}
                name={organization.name}
              />
            )}
          </div>
        }
        description={`${organization.slug} · joined ${formatDate(organization.createdAt)}`}
        title={organization.name}
      />

      {organization.suspendedAt && (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              Suspended on {formatDateTime(organization.suspendedAt, LONDON)}
            </Alert.Title>
            <Alert.Description>
              “{organization.suspendedReason}” Nothing sells, and the team can only read, refund and
              scan.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <KpiGroup columns={4}>
        <Kpi
          detail={`${formatCount(organization.orders)} orders, all time`}
          label="Buyers paid"
          value={formatAmounts(organization.gross)}
        />
        <Kpi detail="All time" label="Our fees" value={formatAmounts(organization.platformFee)} />
        <Kpi
          detail={`${formatCount(organization.eventCount)} in all`}
          label="Events on sale"
          value={formatCount(organization.publishedEventCount)}
        />
        <Kpi
          detail={organization.vatNumber ? `VAT ${organization.vatNumber}` : 'Not VAT registered'}
          label="Payouts"
          value={PAYOUT_LABELS[organization.payouts]}
        />
      </KpiGroup>

      <UrlTabs fallback="terms" label="This organisation" tabs={tabs} />
    </div>
  );
}
