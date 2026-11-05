import { Check } from '@gravity-ui/icons';

const STEPS = ['Tickets', 'Your details', 'Payment'] as const;

export type CheckoutStep = (typeof STEPS)[number];

export type CheckoutStepsProps = { current: CheckoutStep };

/** Doc 04's three short steps, so a buyer can see how little is left. */
export function CheckoutSteps({ current }: CheckoutStepsProps) {
  const position = STEPS.indexOf(current);

  return (
    <ol aria-label="Checkout progress" className="flex items-center gap-2 text-sm">
      {STEPS.map((step, index) => {
        const isDone = index < position;
        const isCurrent = index === position;

        return (
          <li
            key={step}
            aria-current={isCurrent ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            {index > 0 && <span aria-hidden className="h-px w-4 bg-border sm:w-8" />}
            <span
              aria-hidden
              className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                isCurrent
                  ? 'bg-accent text-accent-foreground'
                  : isDone
                    ? 'bg-default text-foreground'
                    : 'border border-border text-muted'
              }`}
            >
              {isDone ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span
              className={`${isCurrent ? 'font-medium' : 'text-muted'} ${isCurrent ? '' : 'max-sm:sr-only'}`}
            >
              <span className="sr-only">
                Step {index + 1} of {STEPS.length}
                {isDone ? ', done' : ''}:{' '}
              </span>
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
