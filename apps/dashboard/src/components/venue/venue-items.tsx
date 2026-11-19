'use client';

import { Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, DropdownItem, Label } from '@heroui/react';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react';

import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Panel } from '../../shared/panel';
import { RowMenu } from '../../shared/row-menu';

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
  /** A first step offered while there are none, such as the usual shifts in one press. */
  emptyAction?: ReactNode;
  /** Resolves to what went wrong, or null once it is gone. */
  onRemove: (item: Item) => Promise<string | null>;
};

type ItemLinesProps = { name: string; detail: ReactNode };

/** A row's name over what it says about the item. */
function ItemLines({ name, detail }: ItemLinesProps) {
  return (
    <>
      <span className="text-sm font-medium">{name}</span>
      <div className="text-xs text-muted">{detail}</div>
    </>
  );
}

type ItemRowProps = {
  name: string;
  detail: ReactNode;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
};

/** A row: the whole of it opens its form, and its menu keeps Delete a deliberate second step. */
function ItemRow({ name, detail, canEdit, onEdit, onRemove }: ItemRowProps) {
  const t = useTranslations('venue.items');

  return (
    <li className="flex items-start gap-2 py-3 first:pt-0 last:pb-0">
      {canEdit ? (
        <button
          aria-label={t('edit', { name })}
          className="-m-1 flex min-w-0 grow flex-col gap-1 rounded-md p-1 text-start hover:bg-default/40 focus-visible:outline-2 focus-visible:outline-focus"
          type="button"
          onClick={onEdit}
        >
          <ItemLines detail={detail} name={name} />
        </button>
      ) : (
        <div className="flex min-w-0 grow flex-col gap-1">
          <ItemLines detail={detail} name={name} />
        </div>
      )}
      {canEdit && (
        <RowMenu
          label={t('actions', { name })}
          onAction={(key) => {
            if (key === 'edit') {
              onEdit();
            } else {
              onRemove();
            }
          }}
        >
          <DropdownItem id="edit" textValue={t('editShort')}>
            <Pencil aria-hidden />
            <Label>{t('editShort')}</Label>
          </DropdownItem>
          <DropdownItem id="remove" textValue={t('removeShort')} variant="danger">
            <TrashBin aria-hidden />
            <Label>{t('removeShort')}</Label>
          </DropdownItem>
        </RowMenu>
      )}
    </li>
  );
}

/**
 * One part of a venue's setup as a titled list: halls, shifts, packages, add-ons or peak prices.
 * The whole row opens its form for whoever may change it, and its menu holds Edit and Delete,
 * so ten rows aren't twenty icons (decision 827); one form serves adding and changing.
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
  emptyAction,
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
        <EmptyState
          isPlain
          action={canEdit ? emptyAction : undefined}
          icon={icon}
          size="sm"
          title={emptyTitle}
        >
          {emptyHint}
        </EmptyState>
      ) : (
        <ul aria-label={title} className="flex flex-col divide-y divide-separator">
          {items.map((item) => (
            <ItemRow
              key={item.id}
              canEdit={canEdit}
              detail={detail(item)}
              name={item.name}
              onEdit={() => {
                setEditing({ item });
              }}
              onRemove={() => {
                setRemoving(item);
              }}
            />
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
