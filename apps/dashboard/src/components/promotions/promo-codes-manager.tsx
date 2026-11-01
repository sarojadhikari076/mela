'use client';

import { Ellipsis } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  EmptyStateRoot,
  Heading,
  Label,
  Paragraph,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
  toast,
} from '@heroui/react';
import { promoCodesControllerRemove } from '@ticketpulse/api-client';
import type { PromoCodeView, TicketTypeView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { describeDiscount, PROMO_STATE_COLORS, PROMO_STATE_LABELS } from '../../lib/promo-labels';
import { ConfirmDialog } from '../team/confirm-dialog';
import { PromoCodeDrawer } from './promo-code-drawer';

const UNREACHABLE = "We couldn't reach the server. Nothing has changed.";

function appliesTo(code: PromoCodeView, tickets: TicketTypeView[]): string {
  const names = tickets.filter(({ id }) => code.ticketTypeIds.includes(id)).map(({ name }) => name);

  return names.length === 0 ? 'Every ticket' : names.join(', ');
}

export function PromoCodesManager({
  organizationId,
  eventId,
  timezone,
  codes,
  tickets,
  canEdit,
}: {
  organizationId: string;
  eventId: string;
  timezone: string;
  codes: PromoCodeView[];
  tickets: TicketTypeView[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ promoCode?: PromoCodeView } | null>(null);
  const [removing, setRemoving] = useState<PromoCodeView | null>(null);

  async function remove({ id, code }: PromoCodeView): Promise<string | null> {
    try {
      const { response, error } = await promoCodesControllerRemove({
        client: browserApi,
        path: { orgId: organizationId, eventId, promoCodeId: id },
      });

      if (!response?.ok) {
        return (error as { title?: string } | undefined)?.title ?? UNREACHABLE;
      }

      toast.success(`${code} deleted`);
      router.refresh();

      return null;
    } catch {
      return UNREACHABLE;
    }
  }

  return (
    <section aria-label="Promo codes" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2} className="text-lg">
            Promo codes
          </Heading>
          <Paragraph size="sm" className="text-muted">
            Discounts come off each ticket, before the booking fee. Buyers can use them once
            checkout is live.
          </Paragraph>
        </div>
        {canEdit && (
          <Button
            variant="secondary"
            onPress={() => {
              setEditing({});
            }}
          >
            Add promo code
          </Button>
        )}
      </div>

      {codes.length === 0 ? (
        <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-10 text-center">
          <Heading level={3} className="text-base">
            No promo codes yet
          </Heading>
          <Paragraph size="sm" className="text-muted">
            Reward early supporters, or thank a partner with a discount.
          </Paragraph>
        </EmptyStateRoot>
      ) : (
        <TableRoot>
          <TableScrollContainer>
            <TableContent aria-label="Promo codes">
              <TableHeader>
                <TableColumn isRowHeader>Code</TableColumn>
                <TableColumn className="hidden md:table-cell">Applies to</TableColumn>
                <TableColumn>Used</TableColumn>
                <TableColumn>Status</TableColumn>
                <TableColumn>
                  <span className="sr-only">Actions</span>
                </TableColumn>
              </TableHeader>
              <TableBody>
                {codes.map((code) => (
                  <TableRow key={code.id} id={code.id}>
                    <TableCell>
                      <span className="font-medium">{code.code}</span>
                      <span className="block text-xs text-muted">{describeDiscount(code)}</span>
                    </TableCell>
                    <TableCell className="hidden whitespace-normal md:table-cell">
                      {appliesTo(code, tickets)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {code.used.toLocaleString('en-GB')}
                      {code.maxUses !== null && (
                        <span className="text-muted">
                          {' '}
                          of {code.maxUses.toLocaleString('en-GB')}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip color={PROMO_STATE_COLORS[code.state]} size="sm" variant="soft">
                        {PROMO_STATE_LABELS[code.state]}
                      </Chip>
                    </TableCell>
                    <TableCell className="text-end">
                      {canEdit && (
                        <DropdownRoot>
                          <Button
                            isIconOnly
                            aria-label={`Actions for ${code.code}`}
                            size="sm"
                            variant="ghost"
                          >
                            <Ellipsis aria-hidden />
                          </Button>
                          <DropdownPopover>
                            <DropdownMenu
                              aria-label={`Actions for ${code.code}`}
                              disabledKeys={code.used > 0 ? ['delete'] : []}
                              onAction={(key) => {
                                if (key === 'edit') {
                                  setEditing({ promoCode: code });
                                } else {
                                  setRemoving(code);
                                }
                              }}
                            >
                              <DropdownItem id="edit" textValue="Edit">
                                <Label>Edit</Label>
                              </DropdownItem>
                              <DropdownItem id="delete" textValue="Delete" variant="danger">
                                <Label>Delete</Label>
                              </DropdownItem>
                            </DropdownMenu>
                          </DropdownPopover>
                        </DropdownRoot>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableContent>
          </TableScrollContainer>
        </TableRoot>
      )}

      {editing && (
        <PromoCodeDrawer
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
          body="Nobody has used this code, so nothing else changes."
          confirm="Delete code"
          title={`Delete ${removing.code}?`}
          onClose={() => {
            setRemoving(null);
          }}
          onConfirm={() => remove(removing)}
        />
      )}
    </section>
  );
}
