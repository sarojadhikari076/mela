import { buttonVariants, Paragraph } from '@heroui/react';
import { AUDIT_CATEGORIES, listAuditQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata, Route } from 'next';
import NextLink from 'next/link';

import { AuditLogTable } from '../../../components/audit-log-table';
import { EmptySection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { AUDIT_CATEGORY_LABELS } from '../../../lib/audit-labels';
import { getActiveMembership, getAuditLog } from '../../../lib/session';

export const metadata: Metadata = { title: 'Audit log · TicketPulse' };

const TITLE = 'Audit log';
const DESCRIPTION = 'A permanent record of sensitive changes. Entries can’t be edited or removed.';

const FILTERS = [
  { label: 'Everything', href: '/audit-log', category: undefined },
  ...AUDIT_CATEGORIES.map((category) => ({
    label: AUDIT_CATEGORY_LABELS[category],
    href: `/audit-log?category=${category}`,
    category,
  })),
];

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; cursor?: string }>;
}) {
  const organization = await getActiveMembership();
  // A hand-edited address falls back to the newest entries, not an error page.
  const parsed = listAuditQuerySchema.safeParse(await searchParams);
  const { category, cursor } = parsed.success ? parsed.data : {};
  const log =
    organization &&
    (await getAuditLog(organization.id, {
      ...(category && { category }),
      ...(cursor && { cursor }),
    }));

  if (!log) {
    return (
      <EmptySection
        title={TITLE}
        description={DESCRIPTION}
        emptyTitle="Only owners and admins can see the audit log"
        emptyHint="Ask your organisation's owner if you need access."
      />
    );
  }

  const older = new URLSearchParams({
    ...(category && { category }),
    ...(log.nextCursor && { cursor: log.nextCursor }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <nav aria-label="Filter the audit log" className="flex gap-1">
        {FILTERS.map(({ label, href, category: filter }) => (
          <NextLink
            key={label}
            aria-current={filter === category ? 'page' : undefined}
            className={buttonVariants({
              variant: filter === category ? 'secondary' : 'ghost',
              size: 'sm',
            })}
            href={href as Route}
          >
            {label}
          </NextLink>
        ))}
      </nav>
      {log.items.length === 0 ? (
        <Paragraph className="text-muted">
          Nothing here yet. Changes to your team and events will appear as they happen.
        </Paragraph>
      ) : (
        <AuditLogTable
          entries={log.items.map((entry) => ({
            ...entry,
            when: formatDateTime(entry.at, { timeZone: 'Europe/London' }),
          }))}
        />
      )}
      {log.nextCursor && (
        <NextLink
          className={`${buttonVariants({ variant: 'secondary' })} self-start`}
          href={`/audit-log?${older.toString()}` as Route}
        >
          Older entries
        </NextLink>
      )}
    </div>
  );
}
