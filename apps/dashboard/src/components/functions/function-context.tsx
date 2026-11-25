'use client';

import type { Occasion } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { createContext, use, useCallback, type ReactNode } from 'react';

type FunctionValue = { occasion: Occasion; reload: () => void };

const FunctionContext = createContext<FunctionValue | null>(null);

export type FunctionProviderProps = { occasion: Occasion; children: ReactNode };

/**
 * The function a console's pages are about (A3), read once on the server by its layout. A change
 * reads it again there, so the header, the tabs and every page agree.
 */
export function FunctionProvider({ occasion, children }: FunctionProviderProps) {
  const router = useRouter();
  const reload = useCallback(() => {
    router.refresh();
  }, [router]);

  return <FunctionContext value={{ occasion, reload }}>{children}</FunctionContext>;
}

/** The console's function, and a way to read it again after a change. */
export function useFunction(): FunctionValue {
  const value = use(FunctionContext);

  if (!value) {
    throw new Error('useFunction is for a function console’s pages.');
  }

  return value;
}
