'use client';

import { Percent, Plus, Shapes3 } from '@gravity-ui/icons';
import { Button, ButtonGroup } from '@heroui/react';
import { PROMO_STATES } from '@mela/contracts';
import type {
  Page,
  PromoBatchList,
  PromoCodeView,
  TicketTypeView,
  CurrencyCode,
} from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { ConfirmDialog } from '../../shared/confirm-dialog';
import { DataGrid } from '../../shared/data/data-grid';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, ToolbarLabel } from '../../shared/data/list-toolbar';
import { ListTemplate } from '../../shared/templates/list-template';

import { promoCodeColumns } from './promo-code-columns';
import { PromoCodeDrawer } from './promo-code-drawer';
import { ListActions } from './promo-list-actions';
import { usePromoRemoval } from './use-promo-removal';

export type PromoCodesManagerProps = {
  /** The page's header, inside the list so the table takes only the height left over. */
  header: ReactNode;
  organizationId: string;
  eventId: string;
  timezone: string;
  currency: CurrencyCode;
  page: Page<PromoCodeView>;
  batches: PromoBatchList['items'];
  tickets: TicketTypeView[];
  canEdit: boolean;
  isFiltered: boolean;
};

export function PromoCodesManager({
  header,
  organizationId,
  eventId,
  timezone,
  currency,
  page,
  batches,
  tickets,
  canEdit,
  isFiltered,
}: PromoCodesManagerProps) {
  const t = useTranslations('promotions');
  const labels = useTranslations('promoLabels');
  const remove = usePromoRemoval({ organizationId, eventId });
  const [editing, setEditing] = useState<{ promoCode?: PromoCodeView; isBatch?: boolean } | null>(
    null,
  );
  const [removing, setRemoving] = useState<PromoCodeView | null>(null);

  /**
   * The same two buttons in the toolbar and in the empty state. Only the toolbar's words drop to
   * `ToolbarLabel` on a narrow row: an empty state has no toolbar to measure, so there they would
   * be icons with no words at every width, as Guest list's were not.
   */
  const addCode = (isToolbar: boolean) =>
    canEdit && (
      <ButtonGroup variant="secondary">
        <Button
          onPress={() => {
            setEditing({ isBatch: true });
          }}
        >
          <Shapes3 aria-hidden />
          {isToolbar ? <ToolbarLabel>{t('generate')}</ToolbarLabel> : t('generate')}
        </Button>
        <Button
          onPress={() => {
            setEditing({});
          }}
        >
          <ButtonGroup.Separator />
          <Plus aria-hidden />
          {isToolbar ? <ToolbarLabel>{t('add')}</ToolbarLabel> : t('add')}
        </Button>
      </ButtonGroup>
    );

  const stateFilter = {
    param: 'state',
    label: t('filterStatus'),
    allLabel: t('allStatuses'),
    options: PROMO_STATES.map((value) => ({ value, label: labels(`state.${value}`) })),
  };

  const batchFilter = {
    param: 'batch',
    label: t('filterBatch'),
    allLabel: t('allBatches'),
    options: batches.map(({ name, codes }) => ({
      value: name,
      label: t('batchOption', { name, count: codes }),
    })),
  };

  const columns = promoCodeColumns({
    tickets,
    canEdit,
    onEdit: (code) => {
      setEditing({ promoCode: code });
    },
    onRemove: (code) => {
      setRemoving(code);
    },
    t,
    labels,
  });

  return (
    <ListTemplate aria-label={t('region')}>
      {header}
      {page.total === 0 && !isFiltered ? (
        <EmptyState action={addCode(false)} icon={Percent} size="lg" title={t('empty')}>
          {t('emptyHint')}
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar
            filters={batches.length > 0 ? [stateFilter, batchFilter] : [stateFilter]}
            searchLabel={t('search')}
          >
            <ListActions canEdit={canEdit} eventId={eventId} organizationId={organizationId} />
            {addCode(true)}
          </ListToolbar>
          <DataGrid
            columns={columns}
            empty={
              <EmptyState isPlain size="sm" title={t('noMatch')}>
                {t('noMatchHint')}
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label={t('gridLabel')}
            page={page}
            // Every other list in the dashboard opens its row, and a card that looks pressable
            // and does nothing is worse than one that does not. The row's own menu is a column on
            // a wide table and a line at the foot of a card, so editing is not left to it. The
            // menu keeps Delete, which should stay deliberate.
            {...(canEdit && {
              onRowAction: (code: PromoCodeView) => {
                setEditing({ promoCode: code });
              },
            })}
          />
        </ListScope>
      )}

      {editing && (
        <PromoCodeDrawer
          currency={currency}
          isBatch={editing.isBatch ?? false}
          eventId={eventId}
          organizationId={organizationId}
          timezone={timezone}
          tickets={tickets}
          {...(editing.promoCode && { promoCode: editing.promoCode })}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          body={t('deleteBody')}
          confirm={t('deleteConfirm')}
          title={t('deleteTitle', { code: removing.code })}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={() => remove(removing)}
        />
      )}
    </ListTemplate>
  );
}
