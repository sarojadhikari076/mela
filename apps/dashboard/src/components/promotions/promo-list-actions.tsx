'use client';

import { CirclePause, CirclePlay, Ellipsis } from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Spinner,
  toast,
} from '@heroui/react';
import {
  attempt,
  promoCodesControllerExportCodes,
  promoCodesControllerSetBatchStatus,
} from '@mela/api-client';
import { PROMO_STATES } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { DownloadButton } from '../../shared/data/download-button';
import { useList } from '../../shared/data/list-scope';
import { ToolbarLabel } from '../../shared/data/list-toolbar';

export type ListActionsProps = {
  organizationId: string;
  eventId: string;
  canEdit: boolean;
};

/** Inside the list's scope, because what it acts on is whatever the filters show. */
export function ListActions({ organizationId, eventId, canEdit }: ListActionsProps) {
  const router = useRouter();
  const t = useTranslations('promotions.batch');
  const sayProblem = useProblem();
  const { params } = useList();
  const [isBusy, setIsBusy] = useState(false);
  const batch = params.get('batch');
  const path = { orgId: organizationId, eventId };

  async function setActive(name: string, isActive: boolean) {
    setIsBusy(true);

    const result = await attempt(() =>
      promoCodesControllerSetBatchStatus({
        client: browserApi,
        path,
        body: { name, isActive },
      }),
    );

    if (result.ok) {
      toast.success(isActive ? t('resumed', { name }) : t('paused', { name }));
      router.refresh();
    } else {
      toast.danger(sayProblem(result));
    }

    setIsBusy(false);
  }

  return (
    <>
      {canEdit && batch && (
        <DropdownRoot>
          <Button isDisabled={isBusy} variant="tertiary">
            {isBusy ? <Spinner color="current" size="sm" /> : <Ellipsis aria-hidden />}
            <ToolbarLabel>{t('thisBatch')}</ToolbarLabel>
          </Button>
          <DropdownPopover>
            <DropdownMenu
              aria-label={t('actions')}
              onAction={(key) => {
                void setActive(batch, key === 'resume');
              }}
            >
              <DropdownItem id="pause" textValue={t('pauseAll')}>
                <CirclePause aria-hidden />
                <Label>{t('pauseAll')}</Label>
              </DropdownItem>
              <DropdownItem id="resume" textValue={t('resumeAll')}>
                <CirclePlay aria-hidden />
                <Label>{t('resumeAll')}</Label>
              </DropdownItem>
            </DropdownMenu>
          </DropdownPopover>
        </DropdownRoot>
      )}
      <DownloadButton
        fileName={`promo-codes ${batch ?? 'all'}`}
        request={() =>
          promoCodesControllerExportCodes({
            client: browserApi,
            path,
            query: {
              q: params.get('q') ?? undefined,
              batch: batch ?? undefined,
              state: PROMO_STATES.find((state) => state === params.get('state')),
            },
            parseAs: 'text',
          })
        }
      />
    </>
  );
}
