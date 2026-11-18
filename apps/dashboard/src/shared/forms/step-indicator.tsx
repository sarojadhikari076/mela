'use client';

import { Check } from '@gravity-ui/icons';
import { Button, Label, ProgressBar } from '@heroui/react';
import { useTranslations } from 'next-intl';

export type Step = { id: string; label: string };

type StepIndicatorProps = {
  steps: readonly Step[];
  current: number;
  /** Going back to a done step. Steps ahead are reached by Next, which checks the one you're on. */
  onSelect: (index: number) => void;
};

/**
 * Where a short wizard is: numbered steps joined by a line, done ones ticked and linked back, the
 * current one ringed. Under `sm` it is one line and a bar, as three labels don't fit a phone.
 */
export function StepIndicator({ steps, current, onSelect }: StepIndicatorProps) {
  const t = useTranslations('form');
  const label = steps[current]?.label ?? '';

  return (
    <nav aria-label={t('steps')}>
      <div className="flex flex-col gap-2 sm:hidden">
        <ProgressBar
          aria-valuetext={t('stepOf', { current: current + 1, total: steps.length, label })}
          maxValue={steps.length}
          size="sm"
          value={current + 1}
        >
          <Label className="text-sm">
            {t('stepOf', { current: current + 1, total: steps.length, label })}
          </Label>
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      </div>
      <ol className="flex items-center gap-3 max-sm:hidden">
        {steps.map((step, index) => {
          const isDone = index < current;
          const isCurrent = index === current;
          const mark = (
            <>
              <span
                aria-hidden
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                  isDone
                    ? 'bg-foreground text-background'
                    : isCurrent
                      ? 'text-accent ring-2 ring-accent'
                      : 'text-muted ring-1 ring-border'
                }`}
              >
                {isDone ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span
                className={`whitespace-nowrap text-sm ${isCurrent ? 'font-semibold text-foreground' : 'text-muted'}`}
              >
                {step.label}
              </span>
            </>
          );

          return (
            <li key={step.id} className="flex min-w-0 items-center gap-3">
              {index > 0 && <span aria-hidden className="h-px w-8 bg-border" />}
              {isDone ? (
                <Button
                  className="h-auto gap-2 px-0"
                  variant="ghost"
                  onPress={() => {
                    onSelect(index);
                  }}
                >
                  {mark}
                </Button>
              ) : (
                <span
                  aria-current={isCurrent ? 'step' : undefined}
                  className="flex items-center gap-2"
                >
                  {mark}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
