'use client';

import { DragOverlay } from '@dnd-kit/core';
import { Card, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { createPortal } from 'react-dom';

import { useIsHydrated } from '../../shared/use-is-hydrated';

import { TicketCard } from './ticket-card';
import type { Dragged } from './use-board-moves';

export type BoardDragOverlayProps = { dragged: Dragged };

/**
 * What follows the pointer while a card or a column is dragged. It is drawn in the body, not the
 * page: the page's column is a size container, and containment makes an ancestor the overlay's
 * containing block, so a dragged card was drawn and measured away from the pointer and dropped
 * beside where it was let go. React keeps the board's drag context across the portal.
 */
export function BoardDragOverlay({ dragged }: BoardDragOverlayProps) {
  const t = useTranslations('tickets');
  const isHydrated = useIsHydrated();

  if (!isHydrated) {
    return null;
  }

  return createPortal(
    <DragOverlay>
      {dragged?.type === 'card' && <TicketCard isOverlay ticket={dragged.ticket} />}
      {dragged?.type === 'column' && (
        <Card className="w-72 rotate-1 cursor-grabbing p-3 shadow-xl">
          <Card.Title className="text-sm">{dragged.column.category.name}</Card.Title>
          <Paragraph size="sm" className="text-muted">
            {t('overlayCount', { count: dragged.column.tickets.length })}
          </Paragraph>
        </Card>
      )}
    </DragOverlay>,
    document.body,
  );
}
