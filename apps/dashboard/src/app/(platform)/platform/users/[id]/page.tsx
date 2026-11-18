import { Alert, Chip, Paragraph } from '@heroui/react';
import {
  NO_PLATFORM_ACCESS_LABEL,
  ORGANIZATION_ROLE_LABELS,
  PLATFORM_ROLE_LABELS,
} from '@mela/contracts';
import { HOME_TIME_ZONE, formatDate, formatDateTime } from '@mela/i18n';
import type { Metadata, Route } from 'next';
import NextLink from 'next/link';

import { AuditSentence } from '../../../../../components/platform/platform-audit-table';
import { PlatformRoleSelect, UserActions } from '../../../../../components/platform/user-actions';
import { getPlatformUser } from '../../../../../lib/server/platform';
import { getCurrentUser } from '../../../../../lib/server/session';
import { Panel } from '../../../../../shared/panel';
import { PageHeader } from '../../../../../shared/shell/page-header';
import { DetailTemplate } from '../../../../../shared/templates/detail-template';

export const metadata: Metadata = { title: 'Person · Platform · Mela' };

const LONDON = { timeZone: HOME_TIME_ZONE };

export type PlatformUserPageProps = { params: Promise<{ id: string }> };

export default async function PlatformUserPage({ params }: PlatformUserPageProps) {
  const { id } = await params;
  const [detail, me] = await Promise.all([getPlatformUser(id), getCurrentUser()]);
  const { user, memberships, history, activeSessions } = detail;
  const isAdmin = me?.platformRole === 'ADMIN';
  const isSelf = me?.id === user.id;

  return (
    <DetailTemplate
      header={
        <>
          <PageHeader
            actions={<UserActions isAdmin={isAdmin} isSelf={isSelf} user={user} />}
            description={`${user.email} · joined ${formatDate(user.createdAt)}`}
            title={user.name}
          />

          {user.disabledAt && (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Disabled on {formatDateTime(user.disabledAt, LONDON)}</Alert.Title>
                <Alert.Description>“{user.disabledReason}” They can’t sign in.</Alert.Description>
              </Alert.Content>
            </Alert>
          )}
        </>
      }
      rail={
        <>
          <Panel title="Account">
            <dl className="grid gap-y-4 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted">Signs in with</dt>
                <dd className="capitalize">{user.signInMethods.join(', ') || 'Nothing yet'}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted">Two-step verification</dt>
                <dd>{user.twoFactorEnabled ? 'On' : 'Off'}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted">Last signed in</dt>
                <dd>{user.lastSignInAt ? formatDateTime(user.lastSignInAt, LONDON) : 'Never'}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted">Signed in now</dt>
                <dd>
                  {activeSessions === 1
                    ? '1 browser or device'
                    : `${String(activeSessions)} browsers or devices`}
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel
            description={
              isSelf
                ? 'Another admin changes your own access.'
                : 'Who on Mela’s own team can open this console'
            }
            title="Mela staff"
          >
            {isAdmin ? (
              <PlatformRoleSelect isDisabled={isSelf} user={user} />
            ) : (
              <Paragraph size="sm">
                {user.platformRole
                  ? PLATFORM_ROLE_LABELS[user.platformRole]
                  : NO_PLATFORM_ACCESS_LABEL}
              </Paragraph>
            )}
          </Panel>
        </>
      }
    >
      <Panel description="Where they work, and their role there" title="Organisations">
        {memberships.length === 0 ? (
          <Paragraph size="sm" className="text-muted">
            In no organisation.
          </Paragraph>
        ) : (
          <ul className="flex flex-col divide-y divide-separator">
            {memberships.map((membership) => (
              <li
                key={membership.organizationId}
                className="flex items-center gap-3 py-2.5 text-sm"
              >
                <NextLink
                  className="min-w-0 flex-1 truncate font-medium hover:underline"
                  href={`/platform/organizations/${membership.organizationId}` as Route}
                >
                  {membership.organizationName}
                </NextLink>
                <span className="text-xs text-muted">since {formatDate(membership.joinedAt)}</span>
                <Chip size="sm" variant="soft">
                  {ORGANIZATION_ROLE_LABELS[membership.role]}
                </Chip>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel description="What Mela staff changed on this account" title="History">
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
    </DetailTemplate>
  );
}
