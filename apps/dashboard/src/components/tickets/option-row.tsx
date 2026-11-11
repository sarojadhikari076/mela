'use client';

import { Pencil, Sliders, TrashBin } from '@gravity-ui/icons';
import { Chip, DropdownItem, Heading, Label, Paragraph } from '@heroui/react';
import type { OptionGroupView } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useTranslations } from 'next-intl';

import { RowMenu } from '../../shared/row-menu';

type RowWords = ReturnType<typeof useTranslations<'options.row'>>;

function describeChoice(
  { name, priceChange, stock }: OptionGroupView['choices'][number],
  t: RowWords,
) {
  const parts = [name];

  if (priceChange.amountMinor > 0) {
    parts.push(`+${formatMoney(priceChange)}`);
  }

  if (stock) {
    parts.push(t('left', { available: stock.available }));
  }

  return parts.join(' ');
}

function askedOn(group: OptionGroupView, ticketNames: ReadonlyMap<string, string>, t: RowWords) {
  const names = group.ticketTypeIds.flatMap((id) => ticketNames.get(id) ?? []);

  return names.length === 0 ? t('notOnTicket') : t('onTickets', { names: names.join(', ') });
}

export type OptionRowProps = {
  group: OptionGroupView;
  ticketNames: ReadonlyMap<string, string>;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
};

export function OptionRow({ group, ticketNames, canEdit, onEdit, onRemove }: OptionRowProps) {
  const { name, description, type, scope, isRequired, isSensitive, choices } = group;
  const t = useTranslations('options.row');
  const labels = useTranslations('ticketLabels');

  return (
    <li className="flex items-start gap-3 p-4" data-testid={`option-${name}`}>
      <Sliders aria-hidden className="mt-0.5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Heading level={3} className="text-sm leading-5 font-semibold break-words">
          {name}
        </Heading>
        {description && (
          <Paragraph size="sm" className="text-muted">
            {description}
          </Paragraph>
        )}
        <div className="flex flex-wrap gap-1">
          <Chip size="sm">{labels(`optionTypeBadge.${type}`)}</Chip>
          <Chip size="sm">{labels(`optionScopeBadge.${scope}`)}</Chip>
          <Chip size="sm">{isRequired ? labels('required') : labels('optional')}</Chip>
          {isSensitive && (
            <Chip color="warning" size="sm" variant="soft">
              {t('healthData')}
            </Chip>
          )}
        </div>
        {choices.length > 0 && (
          <Paragraph size="sm">
            {choices.map((choice) => describeChoice(choice, t)).join(' · ')}
          </Paragraph>
        )}
        <Paragraph size="sm" className="text-muted">
          {askedOn(group, ticketNames, t)}
        </Paragraph>
      </div>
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
          <DropdownItem id="edit" textValue={t('edit')}>
            <Pencil aria-hidden />
            <Label>{t('edit')}</Label>
          </DropdownItem>
          <DropdownItem id="remove" textValue={t('remove')} variant="danger">
            <TrashBin aria-hidden />
            <Label>{t('remove')}</Label>
          </DropdownItem>
        </RowMenu>
      )}
    </li>
  );
}
