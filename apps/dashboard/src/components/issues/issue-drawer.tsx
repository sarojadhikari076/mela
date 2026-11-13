'use client';

import { Link as LinkIcon, Receipt } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  Heading,
  Link,
  Paragraph,
  SheetBody,
  SheetHeader,
  SheetHeading,
  Skeleton,
} from '@heroui/react';
import { problemOf } from '@mela/api-client';
import {
  issuesControllerAssigneesOptions,
  issuesControllerFindOptions,
  issuesControllerListOptions,
} from '@mela/api-client/query';
import {
  issueDetailSchema,
  issueListSchema,
  type IssueDetail,
  type IssueKind,
} from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { Breakable, SheetPanel } from '@mela/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import NextLink from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTimeZone, useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { Fact } from '../../shared/fact';

import { ISSUE_STATUS_COLORS } from './issue-labels';
import { Composer, Thread } from './issue-thread';
import { Triage } from './issue-triage';

const ISSUE_PARAM = 'issue';
const LINK_CANDIDATES = 50;

/** Lost and found are each other's candidates. Nothing else is matched. */
const OPPOSITE: Partial<Record<IssueKind, IssueKind>> = {
  LOST_ITEM: 'FOUND_ITEM',
  FOUND_ITEM: 'LOST_ITEM',
};

/** The open report lives in the address, so the urgent email's link opens it. */
export function useOpenIssue() {
  const pathname = usePathname();
  const params = useSearchParams();

  const go = useCallback(
    (issueId: string | null) => {
      const next = new URLSearchParams(params);

      if (issueId) {
        next.set(ISSUE_PARAM, issueId);
      } else {
        next.delete(ISSUE_PARAM);
      }

      const query = next.toString();

      window.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}`);
    },
    [params, pathname],
  );

  return {
    issueId: params.get(ISSUE_PARAM),
    open: go,
    close: useCallback(() => {
      go(null);
    }, [go]),
  };
}

export type IssueDrawerProps = {
  organizationId: string;
  issueId: string;
  /** Opens another report, such as the one this is matched with. */
  onOpen: (issueId: string) => void;
  onClose: () => void;
};

export function IssueDrawer({ organizationId, issueId, onOpen, onClose }: IssueDrawerProps) {
  const t = useTranslations('issue');
  const tCommon = useTranslations('common');
  const language = useLocale();
  const timeZone = useTimeZone();
  const sayProblem = useProblem();
  const router = useRouter();
  const queryClient = useQueryClient();
  const path = useMemo(() => ({ orgId: organizationId, issueId }), [organizationId, issueId]);
  const detailOptions = issuesControllerFindOptions({ client: browserApi, path });
  const found = useQuery(detailOptions);
  const people = useQuery(issuesControllerAssigneesOptions({ client: browserApi, path }));
  const issue = useMemo(
    () => (found.data === undefined ? null : issueDetailSchema.parse(found.data)),
    [found.data],
  );

  /**
   * A lost report is matched with found ones, and the other way round. The query is built with
   * the report's own event and kind, so it can only run once that has loaded.
   */
  const other = issue === null ? undefined : OPPOSITE[issue.kind];
  const matches = useQuery({
    ...issuesControllerListOptions({
      client: browserApi,
      path: { orgId: organizationId },
      query: {
        eventId: issue?.eventId,
        kind: other,
        status: 'ALL',
        pageSize: LINK_CANDIDATES,
      },
    }),
    enabled: other !== undefined,
  });

  const assignees = people.data?.items ?? [];
  const candidates = matches.data === undefined ? [] : issueListSchema.parse(matches.data).items;
  const failure = found.error === null ? null : problemOf(found.error);
  const problem =
    failure === null ? null : failure.status === 404 ? t('drawer.notFound') : sayProblem(failure);

  /**
   * Triage and the composer both answer with the report as it now is, so it goes straight into
   * the cache: the thread shows the new message without a second read. The list behind is a
   * server component, so it is read again.
   */
  const changed = (next: IssueDetail) => {
    queryClient.setQueryData(detailOptions.queryKey, next);
    router.refresh();
  };

  return (
    <SheetPanel
      label={issue ? t('drawer.reportCode', { reference: issue.reference }) : t('drawer.report')}
      width="lg"
      onClose={onClose}
    >
      <SheetHeader>
        <SheetHeading>{issue?.summary ?? t('drawer.report')}</SheetHeading>
        {issue && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
            <Chip color={ISSUE_STATUS_COLORS[issue.status]} size="sm" variant="soft">
              {t(`status.${issue.status}`)}
            </Chip>
            {issue.priority === 'URGENT' && (
              <Chip color="danger" size="sm" variant="soft">
                {t('urgent')}
              </Chip>
            )}
            <span className="text-muted">
              {t(`kind.${issue.kind}`)} · <span className="font-mono">{issue.reference}</span> ·{' '}
              {issue.eventName}
            </span>
          </div>
        )}
      </SheetHeader>
      <SheetBody>
        {problem ? (
          <div className="flex flex-col items-start gap-3">
            <Paragraph size="sm">{problem}</Paragraph>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                void found.refetch();
              }}
            >
              {tCommon('tryAgain')}
            </Button>
          </div>
        ) : !issue ? (
          <div
            aria-busy="true"
            aria-label={tCommon('loading')}
            className="flex flex-col gap-4"
            role="status"
          >
            <Skeleton className="h-8 w-full rounded-md" />
            <Skeleton className="h-32 w-full rounded-lg" />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <Triage
              assignees={assignees}
              candidates={candidates}
              issue={issue}
              organizationId={organizationId}
              onChange={changed}
            />

            <dl className="@container/facts grid gap-3 rounded-lg border border-border p-4 @medium/facts:grid-cols-2">
              {issue.source === 'STAFF' ? (
                <Fact label={t('drawer.from')}>{t('source.STAFF')}</Fact>
              ) : (
                <>
                  <Fact label={t('drawer.reportedBy')}>
                    {issue.reporterName}
                    <span className="block text-xs text-muted">{t(`source.${issue.source}`)}</span>
                  </Fact>
                  <Fact label={t('drawer.contact')}>
                    <Link href={`mailto:${issue.reporterEmail}`}>
                      <Breakable value={issue.reporterEmail} />
                    </Link>
                    {issue.reporterPhone && (
                      <Link className="block" href={`tel:${issue.reporterPhone}`}>
                        {issue.reporterPhone}
                      </Link>
                    )}
                  </Fact>
                </>
              )}
              {issue.item && <Fact label={t('drawer.item')}>{issue.item}</Fact>}
              {issue.location && <Fact label={t('drawer.where')}>{issue.location}</Fact>}
              {issue.when && <Fact label={t('drawer.when')}>{issue.when}</Fact>}
              <Fact label={t('drawer.reported')}>
                {formatDateTimeIn(issue.createdAt, { language, timeZone })}
              </Fact>
              {issue.orderId && issue.orderCode && (
                <Fact label={t('drawer.order')}>
                  <NextLink
                    className="inline-flex items-center gap-1 text-link"
                    href={`/orders?order=${issue.orderId}` as Route}
                  >
                    <Receipt aria-hidden className="size-3.5" />
                    {issue.orderCode}
                  </NextLink>
                </Fact>
              )}
              {issue.related && (
                <Fact label={t('drawer.matchedWith')}>
                  <Button
                    className="-ms-2 text-start whitespace-normal"
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      if (issue.related) {
                        onOpen(issue.related.id);
                      }
                    }}
                  >
                    <LinkIcon aria-hidden className="size-3.5" />
                    {issue.related.reference}: {issue.related.summary}
                  </Button>
                </Fact>
              )}
              {issue.details && (
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="text-xs text-muted">{t('drawer.details')}</dt>
                  <dd className="text-sm whitespace-pre-line break-words">{issue.details}</dd>
                </div>
              )}
            </dl>

            <section aria-label={t('drawer.thread')} className="flex flex-col gap-3">
              <Heading level={3} className="text-sm font-semibold">
                {t('drawer.conversation')}
              </Heading>
              <Thread issue={issue} />
            </section>

            <Composer issue={issue} organizationId={organizationId} onSaved={changed} />
          </div>
        )}
      </SheetBody>
    </SheetPanel>
  );
}
