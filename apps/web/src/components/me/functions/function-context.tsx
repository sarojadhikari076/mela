'use client';

import type { Occasion } from '@mela/contracts';
import { createContext, use, type ReactNode } from 'react';

type FunctionValue = { occasion: Occasion; reload: () => void };

const FunctionContext = createContext<FunctionValue | null>(null);

export type FunctionProviderProps = FunctionValue & { children: ReactNode };

/**
 * The function a console's pages are about, read once by its layout in the browser. A change
 * reads it again there, so the header, the tabs and every page agree.
 */
export function FunctionProvider({ occasion, reload, children }: FunctionProviderProps) {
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
