'use client';

import { Paragraph } from '@heroui/react';
import type { PublicTicket } from '@mela/contracts';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { EMPTY_ANSWER, type Answer, type ItemAnswers } from '../../lib/basket';

/**
 * The only thing on this page that needs HeroUI's `Select`, `ListBox`, `Checkbox` and
 * `TextField`, and most baskets never show one: a question is asked per ticket type and most
 * tickets have none. Split out so a buyer downloads those components when a ticket with options
 * is actually in the basket (doc 18, Phase 6).
 */
const OptionField = dynamic(async () => (await import('../option-field')).OptionField);

export type ItemOptionsProps = {
  ticket: PublicTicket;
  items: ItemAnswers[];
  showMissing: boolean;
  onChange: (index: number, optionId: string, answer: Answer) => void;
};

/** What's asked about each item, so two of the same ticket can have different answers. */
export function ItemOptions({ ticket, items, showMissing, onChange }: ItemOptionsProps) {
  const t = useTranslations('picker');

  return (
    <div className="flex flex-col gap-4">
      {items.map((item, index) => (
        <div key={index} className="flex flex-col gap-3 border-t border-separator pt-4">
          {items.length > 1 && (
            <Paragraph size="sm" className="font-medium">
              {t('numbered', { name: ticket.name, number: index + 1 })}
            </Paragraph>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {ticket.options.map((option) => {
              const answer = item[option.id] ?? EMPTY_ANSWER;
              const isMissing =
                showMissing &&
                option.isRequired &&
                answer.choiceIds.length === 0 &&
                answer.text === '';

              return (
                <OptionField
                  key={option.id}
                  answer={answer}
                  context={t('numbered', { name: ticket.name, number: index + 1 })}
                  error={isMissing ? t('needed') : undefined}
                  question={option}
                  onChange={(next) => {
                    onChange(index, option.id, next);
                  }}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
