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
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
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
      toast.success(isActive ? `${name} resumed` : `${name} paused`);
      router.refresh();
    } else {
      toast.danger(result.message);
    }

    setIsBusy(false);
  }

  return (
    <>
      {canEdit && batch && (
        <DropdownRoot>
          <Button isDisabled={isBusy} variant="ghost">
            {isBusy ? <Spinner color="current" size="sm" /> : <Ellipsis aria-hidden />}
            <ToolbarLabel>This batch</ToolbarLabel>
          </Button>
          <DropdownPopover>
            <DropdownMenu
              aria-label="Actions for this batch"
              onAction={(key) => {
                void setActive(batch, key === 'resume');
              }}
            >
              <DropdownItem id="pause" textValue="Pause every code">
                <CirclePause aria-hidden />
                <Label>Pause every code</Label>
              </DropdownItem>
              <DropdownItem id="resume" textValue="Resume every code">
                <CirclePlay aria-hidden />
                <Label>Resume every code</Label>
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
