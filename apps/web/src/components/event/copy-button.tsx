'use client';

import { Check, Copy } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import { useEffect, useState } from 'react';

/** Copies text, and says so for two seconds. A refused clipboard simply copies nothing. */
export function useCopy() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = setTimeout(() => {
      setCopied(false);
    }, 2_000);

    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return { copied, copy };
}

export type CopyButtonProps = { text: string; label: string; copiedLabel: string };

/** A small secondary button that copies, such as the venue's address. */
export function CopyButton({ text, label, copiedLabel }: CopyButtonProps) {
  const { copied, copy } = useCopy();
  const Icon = copied ? Check : Copy;

  return (
    <button
      className={buttonVariants({ variant: 'secondary', size: 'sm' })}
      type="button"
      onClick={() => void copy(text)}
    >
      <Icon aria-hidden />
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
