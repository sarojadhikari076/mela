'use client';

import {
  Button,
  Chip,
  EmptyStateRoot,
  Heading,
  Paragraph,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { EventView, PoolView, TicketTypeView } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { useState, type ReactNode } from 'react';

import { TICKET_KIND_LABELS } from '../../lib/ticket-labels';
import { PoolDialog } from './pool-dialog';
import { TicketTypeDialog } from './ticket-type-dialog';

type OpenDialog =
  { kind: 'pool'; pool?: PoolView } | { kind: 'ticket'; ticketType?: TicketTypeView } | null;

const FEE_NOTES: Record<EventView['feeMode'], string> = {
  PASS_ON: "TicketPulse's fee is added to the price buyers pay, so you receive your full price.",
  ABSORB: "TicketPulse's fee comes out of your price, so buyers pay exactly what you set.",
};

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <Heading level={2} className="text-lg">
          {title}
        </Heading>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ title, hint }: { title: string; hint: string }) {
  return (
    <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-10 text-center">
      <Heading level={3} className="text-base">
        {title}
      </Heading>
      <Paragraph size="sm" className="text-muted">
        {hint}
      </Paragraph>
    </EmptyStateRoot>
  );
}

export function TicketsManager({
  organizationId,
  event,
  pools,
  ticketTypes,
  canEdit,
}: {
  organizationId: string;
  event: EventView;
  pools: PoolView[];
  ticketTypes: TicketTypeView[];
  canEdit: boolean;
}) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => {
    setDialog(null);
  };
  const poolNames = new Map(pools.map(({ id, name }) => [id, name]));

  return (
    <div className="flex flex-col gap-10">
      <Section
        title="Capacity pools"
        action={
          canEdit && (
            <Button
              variant="secondary"
              onPress={() => {
                setDialog({ kind: 'pool' });
              }}
            >
              Add pool
            </Button>
          )
        }
      >
        {pools.length === 0 ? (
          <Empty
            title="No capacity pools yet"
            hint="A pool sets how many tickets can be sold. Tickets can share one."
          />
        ) : (
          <TableRoot>
            <TableScrollContainer>
              <TableContent aria-label="Capacity pools">
                <TableHeader>
                  <TableColumn isRowHeader>Name</TableColumn>
                  <TableColumn>Capacity</TableColumn>
                  <TableColumn>Sold</TableColumn>
                  <TableColumn>On hold</TableColumn>
                  <TableColumn>Available</TableColumn>
                  <TableColumn>Actions</TableColumn>
                </TableHeader>
                <TableBody>
                  {pools.map((pool) => (
                    <TableRow key={pool.id} id={pool.id}>
                      <TableCell>{pool.name}</TableCell>
                      <TableCell>{pool.capacity}</TableCell>
                      <TableCell>{pool.sold}</TableCell>
                      <TableCell>{pool.held}</TableCell>
                      <TableCell>{pool.available}</TableCell>
                      <TableCell>
                        {canEdit && (
                          <Button
                            aria-label={`Edit ${pool.name}`}
                            size="sm"
                            variant="ghost"
                            onPress={() => {
                              setDialog({ kind: 'pool', pool });
                            }}
                          >
                            Edit
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </TableContent>
            </TableScrollContainer>
          </TableRoot>
        )}
      </Section>

      <Section
        title="Tickets"
        action={
          canEdit && (
            <Button
              isDisabled={pools.length === 0}
              variant="secondary"
              onPress={() => {
                setDialog({ kind: 'ticket' });
              }}
            >
              Add ticket
            </Button>
          )
        }
      >
        {ticketTypes.length === 0 ? (
          <Empty
            title="No tickets yet"
            hint={
              pools.length === 0
                ? 'Add a capacity pool first, then the tickets that draw from it.'
                : 'Add the tickets you want to sell, such as a Weekend Pass.'
            }
          />
        ) : (
          <TableRoot>
            <TableScrollContainer>
              <TableContent aria-label="Tickets">
                <TableHeader>
                  <TableColumn isRowHeader>Name</TableColumn>
                  <TableColumn>Type</TableColumn>
                  <TableColumn>Your price</TableColumn>
                  <TableColumn>Buyers pay</TableColumn>
                  <TableColumn>You receive</TableColumn>
                  <TableColumn>Pools</TableColumn>
                  <TableColumn>Actions</TableColumn>
                </TableHeader>
                <TableBody>
                  {ticketTypes.map((ticketType) => (
                    <TableRow key={ticketType.id} id={ticketType.id}>
                      <TableCell>{ticketType.name}</TableCell>
                      <TableCell>
                        <Chip size="sm">{TICKET_KIND_LABELS[ticketType.kind]}</Chip>
                      </TableCell>
                      <TableCell>{formatMoney(ticketType.price)}</TableCell>
                      <TableCell>{formatMoney(ticketType.buyerPays)}</TableCell>
                      <TableCell>{formatMoney(ticketType.organiserReceives)}</TableCell>
                      <TableCell>
                        {ticketType.poolIds.map((id) => poolNames.get(id)).join(', ')}
                      </TableCell>
                      <TableCell>
                        {canEdit && (
                          <Button
                            aria-label={`Edit ${ticketType.name}`}
                            size="sm"
                            variant="ghost"
                            onPress={() => {
                              setDialog({ kind: 'ticket', ticketType });
                            }}
                          >
                            Edit
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </TableContent>
            </TableScrollContainer>
          </TableRoot>
        )}
        <Paragraph size="sm" className="text-muted">
          {FEE_NOTES[event.feeMode]} Stripe&apos;s processing fee is charged separately.
        </Paragraph>
      </Section>

      {dialog?.kind === 'pool' && (
        <PoolDialog
          organizationId={organizationId}
          eventId={event.id}
          pool={dialog.pool}
          onClose={close}
        />
      )}
      {dialog?.kind === 'ticket' && (
        <TicketTypeDialog
          organizationId={organizationId}
          event={event}
          pools={pools}
          ticketType={dialog.ticketType}
          onClose={close}
        />
      )}
    </div>
  );
}
