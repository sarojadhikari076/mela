'use client';

import { Checkbox, Input, Label, Paragraph, TextField } from '@heroui/react';
import type { OrderDetail } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { Dispatch, SetStateAction } from 'react';

const ADMISSION = 'ADMISSION';

export type RefundItemFieldsProps = {
  order: OrderDetail;
  ticketIds: string[];
  setTicketIds: Dispatch<SetStateAction<string[]>>;
  addOns: Record<string, string>;
  setAddOns: Dispatch<SetStateAction<Record<string, string>>>;
};

/** Which tickets, and how many of each add-on, a partial refund takes back. */
export function RefundItemFields({
  order,
  ticketIds,
  setTicketIds,
  addOns,
  setAddOns,
}: RefundItemFieldsProps) {
  const t = useTranslations('orderRefund');
  const tickets = order.tickets.filter(
    ({ status, isRefunding }) => status === 'VALID' && !isRefunding,
  );
  const extras = order.items
    .filter(({ itemType }) => itemType !== ADMISSION)
    .map((item) => ({ ...item, left: item.quantity - item.refundedQuantity }))
    .filter(({ left }) => left > 0);

  return (
    <div className="flex flex-col gap-2">
      {tickets.map(({ id, name, manualCode }) => (
        <Checkbox
          key={id}
          isSelected={ticketIds.includes(id)}
          onChange={(isSelected) => {
            setTicketIds((chosen) =>
              isSelected ? [...chosen, id] : chosen.filter((ticketId) => ticketId !== id),
            );
          }}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label>
              {name} <span className="font-mono text-xs text-muted">{manualCode}</span>
            </Label>
          </Checkbox.Content>
        </Checkbox>
      ))}
      {extras.map(({ id, name, left }) => (
        <TextField
          key={id}
          fullWidth
          value={addOns[id] ?? ''}
          onChange={(value) => {
            setAddOns((chosen) => ({ ...chosen, [id]: value }));
          }}
        >
          <Label>{t('howMany', { name, left })}</Label>
          <Input inputMode="numeric" />
        </TextField>
      ))}
      {tickets.length + extras.length === 0 && (
        <Paragraph size="sm" className="text-muted">
          {t('allRefunded')}
        </Paragraph>
      )}
    </div>
  );
}
