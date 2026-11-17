'use client';

import { Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { EmptyState, IconButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react';

import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Panel } from '../../shared/panel';

export type VenueItem = { id: string; name: string };

/** The form for an item, new when `item` is undefined, which calls `close` when it is done. */
export type ItemSheet<Item> = (item: Item | undefined, close: () => void) => ReactNode;

export type VenueItemsProps<Item extends VenueItem> = {
  title: string;
  description?: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  addLabel: string;
  emptyTitle: string;
  emptyHint: string;
  items: readonly Item[];
  /** Owners and admins: everyone else on the venue's side reads (decision 671). */
  canEdit: boolean;
  /** What a row says under its name: capacity, a price, the times. */
  detail: (item: Item) => ReactNode;
  sheet: ItemSheet<Item>;
  /** What removing it means, said in the confirmation. */
  removeBody: string;
  /** Resolves to what went wrong, or null once it is gone. */
  onRemove: (item: Item) => Promise<string | null>;
};

/**
 * One part of a venue's setup as a titled list: halls, shifts, packages, add-ons or peak prices.
 * Each row has its pencil and bin for whoever may change it, so a phone needs no menu to reach
 * either, and one form serves adding and changing.
 */
export function VenueItems<Item extends VenueItem>({
  title,
  description,
  icon,
  addLabel,
  emptyTitle,
  emptyHint,
  items,
  canEdit,
  detail,
  sheet,
  removeBody,
  onRemove,
}: VenueItemsProps<Item>) {
  const t = useTranslations('venue.items');
  const [editing, setEditing] = useState<{ item?: Item } | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);
  const close = () => {
    setEditing(null);
  };

  return (
    <Panel
      action={
        canEdit && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setEditing({});
            }}
          >
            <Plus aria-hidden />
            {addLabel}
          </Button>
        )
      }
      description={description}
      title={title}
    >
      {items.length === 0 ? (
        <EmptyState isPlain icon={icon} size="sm" title={emptyTitle}>
          {emptyHint}
        </EmptyState>
      ) : (
        <ul aria-label={title} className="flex flex-col divide-y divide-separator">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 grow flex-col gap-1">
                <span className="text-sm font-medium">{item.name}</span>
                <div className="text-xs text-muted">{detail(item)}</div>
              </div>
              {canEdit && (
                <>
                  <IconButton
                    icon={Pencil}
                    label={t('edit', { name: item.name })}
                    size="sm"
                    tooltip={t('editShort')}
                    variant="ghost"
                    onPress={() => {
                      setEditing({ item });
                    }}
                  />
                  <IconButton
                    icon={TrashBin}
                    label={t('remove', { name: item.name })}
                    size="sm"
                    tooltip={t('removeShort')}
                    variant="ghost"
                    onPress={() => {
                      setRemoving(item);
                    }}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && sheet(editing.item, close)}
      {removing && (
        <ConfirmDialog
          body={removeBody}
          confirm={t('confirmRemove')}
          title={t('removeTitle', { name: removing.name })}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={() => onRemove(removing)}
        />
      )}
    </Panel>
  );
}
