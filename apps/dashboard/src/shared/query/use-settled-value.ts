'use client';

import { useEffect, useState } from 'react';

/**
 * The value once it has stopped changing for `delayMs`, so a read keyed on it waits for a pause
 * in typing rather than asking the server about every keystroke.
 */
export function useSettledValue<Value>(value: Value, delayMs: number): Value {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delayMs);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);

  return settled;
}
