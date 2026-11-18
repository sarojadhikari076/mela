'use client';

import { ArrowUpFromLine, PersonPlus } from '@gravity-ui/icons';
import { Button, ButtonGroup, toast } from '@heroui/react';
import { attempt, guestsControllerExportGuests, guestsControllerRevoke } from '@mela/api-client';
import { fullName, GUEST_STATUSES, type GuestList, type GuestView } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, ToolbarLabel } from '../../shared/data/list-toolbar';
import { ListTemplate } from '../../shared/templates/list-template';
import { OrderDrawer, useOpenOrder } from '../orders/order-drawer';

import { guestColumns } from './guest-columns';
import { GuestDrawer, type GuestTicket } from './guest-drawer';
import { GuestImportDrawer } from './guest-import-drawer';

export type GuestsManagerProps = {
  /** The page's header, inside the list so the table takes only the height left over. */
  header: ReactNode;
  organizationId: string;
  eventId: string;
  page: GuestList;
  tickets: GuestTicket[];
  canEdit: boolean;
  canReadHealth: boolean;
  canRefund: boolean;
  /** Guests can still be added: the event hasn't ended, or been cancelled or archived. */
  isOpen: boolean;
  isFiltered: boolean;
};

/** The guest list for one event. Every guest is a real order, so a row opens the order drawer. */
export function GuestsManager({
  header,
  organizationId,
  eventId,
  page,
  tickets,
  canEdit,
  canReadHealth,
  canRefund,
  isOpen,
  isFiltered,
}: GuestsManagerProps) {
  const t = useTranslations('guest');
  const sayProblem = useProblem();
  const router = useRouter();
  const { orderId, open, close } = useOpenOrder();
  const [editing, setEditing] = useState<{ guest: GuestView | null } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [revoking, setRevoking] = useState<GuestView | null>(null);
  const canAdd = canEdit && isOpen && tickets.length > 0;

  const saved = () => {
    setEditing(null);
    setIsImporting(false);
    router.refresh();
  };

  async function revoke(guest: GuestView): Promise<string | null> {
    const result = await attempt(() =>
      guestsControllerRevoke({
        client: browserApi,
        path: { orgId: organizationId, eventId, guestId: guest.id },
      }),
    );

    if (!result.ok) {
      return sayProblem(result);
    }

    toast.success(t('revoked', { name: fullName(guest) }));
    router.refresh();

    return null;
  }

  /**
   * The same two buttons in two places. In the toolbar their words are `ToolbarLabel`'s, so they
   * drop with every other toolbar word on a narrow row and leave the icons, as Download beside
   * them does: one labelled button next to an unlabelled one looks wrong. In the empty state the
   * words stay: there is no row to save and nothing else to read.
   */
  const addButtons = (isToolbar: boolean) =>
    canAdd && (
      <ButtonGroup variant="secondary">
        <Button
          onPress={() => {
            setIsImporting(true);
          }}
        >
          <ArrowUpFromLine aria-hidden />
          {isToolbar ? <ToolbarLabel>{t('upload')}</ToolbarLabel> : t('upload')}
        </Button>
        <Button
          onPress={() => {
            setEditing({ guest: null });
          }}
        >
          <ButtonGroup.Separator />
          <PersonPlus aria-hidden />
          {isToolbar ? <ToolbarLabel>{t('add')}</ToolbarLabel> : t('add')}
        </Button>
      </ButtonGroup>
    );
  const statusFilter = {
    param: 'status',
    label: t('filterStatus'),
    allLabel: t('everyone'),
    options: GUEST_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
  };
  const columns = guestColumns({
    t,
    canEdit,
    onEdit: (guest) => {
      setEditing({ guest });
    },
    onRevoke: (guest) => {
      setRevoking(guest);
    },
  });

  return (
    <ListTemplate aria-label={t('title')}>
      {header}
      {page.total === 0 && !isFiltered ? (
        <EmptyState action={addButtons(false)} icon={PersonPlus} size="lg" title={t('noneTitle')}>
          {canAdd ? t('noneAdd') : t('noneRead')}
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar filters={[statusFilter]} searchLabel={t('search')}>
            <span className="hidden text-sm text-muted tabular-nums lg:inline">
              {t('placesGiven', { count: page.activeTickets })}
            </span>
            <DownloadButton
              fileName="guest-list"
              request={() =>
                guestsControllerExportGuests({
                  client: browserApi,
                  path: { orgId: organizationId, eventId },
                  parseAs: 'text',
                })
              }
            />
            {addButtons(true)}
          </ListToolbar>
          <DataGrid
            columns={columns}
            empty={
              <EmptyState isPlain size="sm" title={t('noMatch')}>
                {t('noMatchHint')}
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label={t('label')}
            page={page}
            onRowAction={({ id }) => {
              open(id);
            }}
          />
        </ListScope>
      )}

      {editing && (
        <GuestDrawer
          eventId={eventId}
          guest={editing.guest}
          organizationId={organizationId}
          tickets={tickets}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={saved}
        />
      )}
      {isImporting && (
        <GuestImportDrawer
          eventId={eventId}
          organizationId={organizationId}
          tickets={tickets}
          onClose={() => {
            setIsImporting(false);
          }}
          onSaved={saved}
        />
      )}
      {revoking && (
        <ConfirmDialog
          body={t('revokeBody', { count: revoking.quantity, ticket: revoking.ticketName })}
          confirm={t('revoke')}
          title={t('revokeTitle', { name: fullName(revoking) })}
          onClose={() => {
            setRevoking(null);
          }}
          onConfirm={() => revoke(revoking)}
        />
      )}
      {orderId && (
        <OrderDrawer
          key={orderId}
          canReadHealth={canReadHealth}
          canRefund={canRefund}
          orderId={orderId}
          organizationId={organizationId}
          onClose={close}
        />
      )}
    </ListTemplate>
  );
}
