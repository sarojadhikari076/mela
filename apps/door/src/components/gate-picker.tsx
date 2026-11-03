'use client';

import { ArrowLeft } from '@gravity-ui/icons';

import type { ScannableEvent } from '../lib/use-session';

/** Every scan names its gate, so the person at it chooses once, before they start. */
export function GatePicker({
  event,
  onChoose,
  onBack,
}: {
  event: ScannableEvent;
  onChoose: (gateId: string) => void;
  onBack: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4">
      <header className="flex items-center gap-3 pt-2">
        <button aria-label="Choose another event" className="p-2" type="button" onClick={onBack}>
          <ArrowLeft aria-hidden className="size-6" />
        </button>
        <h1 className="min-w-0 flex-1 truncate font-semibold">{event.name}</h1>
      </header>
      <h2 className="text-2xl font-bold">Which gate are you at?</h2>
      <ul className="flex flex-col gap-3">
        {event.gates.map(({ id, name }) => (
          <li key={id}>
            <button
              className="min-h-16 w-full rounded-xl bg-neutral-900 p-4 text-left text-lg font-semibold"
              type="button"
              onClick={() => {
                onChoose(id);
              }}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
