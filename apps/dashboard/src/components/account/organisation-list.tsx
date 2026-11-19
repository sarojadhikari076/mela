'use client';

import { ArrowRightArrowLeft, ArrowRightFromSquare } from '@gravity-ui/icons';
import { Avatar, Chip, DropdownItem, Paragraph, toast } from '@heroui/react';
import { attempt, meControllerLeave } from '@mela/api-client';
import type { OrganizationRole } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { RowMenu } from '../../shared/row-menu';
import { useSwitchOrganization } from '../../shared/shell/use-account-actions';

export type OrganisationRow = {
  id: string;
  name: string;
  role: OrganizationRole;
  isOnlyOwner: boolean;
  isCurrent: boolean;
};

export type OrganisationListProps = { organisations: readonly OrganisationRow[] };

/**
 * The organisations the person belongs to (decision 848): their role in each, the one they're
 * working in, and a way to switch or leave. The only owner can't leave, and the row says why
 * rather than offering what would be refused.
 */
export function OrganisationList({ organisations }: OrganisationListProps) {
  const t = useTranslations('accountPage.organisations');
  const roles = useTranslations('roles');
  const sayProblem = useProblem();
  const router = useRouter();
  const switchTo = useSwitchOrganization();
  const [leaving, setLeaving] = useState<OrganisationRow | null>(null);

  if (organisations.length === 0) {
    return (
      <Paragraph size="sm" className="text-muted">
        {t('none')}
      </Paragraph>
    );
  }

  return (
    <>
      <ul aria-label={t('title')} className="flex flex-col divide-y divide-separator">
        {organisations.map((organisation) => {
          const { id, name, role, isOnlyOwner, isCurrent } = organisation;

          return (
            <li
              key={id}
              aria-label={name}
              className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
            >
              <Avatar className="shrink-0" size="sm">
                <Avatar.Fallback>{name.slice(0, 1).toUpperCase()}</Avatar.Fallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="min-w-0 truncate text-sm font-medium">{name}</span>
                  {isCurrent && (
                    <Chip size="sm" variant="soft">
                      {t('current')}
                    </Chip>
                  )}
                </span>
                <Paragraph className="text-muted" size="xs">
                  {isOnlyOwner ? t('onlyOwner', { role: roles(role) }) : roles(role)}
                </Paragraph>
              </div>
              {(!isCurrent || !isOnlyOwner) && (
                <RowMenu
                  label={t('actions', { name })}
                  onAction={(key) => {
                    if (key === 'switch') {
                      void switchTo(id);
                    } else {
                      setLeaving(organisation);
                    }
                  }}
                >
                  {!isCurrent && (
                    <DropdownItem id="switch" textValue={t('switch')}>
                      <ArrowRightArrowLeft aria-hidden />
                      {t('switch')}
                    </DropdownItem>
                  )}
                  {!isOnlyOwner && (
                    <DropdownItem id="leave" textValue={t('leave')}>
                      <ArrowRightFromSquare aria-hidden />
                      {t('leave')}
                    </DropdownItem>
                  )}
                </RowMenu>
              )}
            </li>
          );
        })}
      </ul>
      {leaving && (
        <ConfirmDialog
          body={t('leaveBody')}
          cancel={t('stay')}
          confirm={t('leave')}
          title={t('leaveTitle', { name: leaving.name })}
          onClose={() => {
            setLeaving(null);
          }}
          onConfirm={async () => {
            const result = await attempt(() =>
              meControllerLeave({ client: browserApi, path: { organizationId: leaving.id } }),
            );

            if (!result.ok) {
              return sayProblem(result);
            }

            toast.success(t('left', { name: leaving.name }));
            router.refresh();
            return null;
          }}
        />
      )}
    </>
  );
}
