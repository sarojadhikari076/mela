'use client';

import { inputVariants } from '@heroui/react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import { usePathname, useRouter } from '../../i18n/navigation';

/** Long enough that a word being typed is one request, short enough to feel instant. */
const TYPING_PAUSE_MS = 250;

export type SearchBoxProps = { label: string; placeholder: string; defaultValue: string };

/**
 * Instant search: the results follow the words as they are typed, through the address, so the
 * server renders them and the back button still works (decision 529). It sits inside a plain GET
 * form, so before this has loaded, or without JavaScript, pressing Enter does the same thing.
 */
export function SearchBox({ label, placeholder, defaultValue }: SearchBoxProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(defaultValue);
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const search = (words: string) => {
    const params = new URLSearchParams(searchParams.toString());

    if (words.trim()) {
      params.set('q', words.trim());
    } else {
      params.delete('q');
    }

    params.delete('cursor');

    const query = params.toString();

    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  };

  return (
    <input
      aria-busy={isPending}
      aria-label={label}
      autoComplete="off"
      className={inputVariants({ fullWidth: true, className: 'min-h-12 text-base' })}
      enterKeyHint="search"
      name="q"
      placeholder={placeholder}
      type="search"
      value={value}
      onChange={(event) => {
        const words = event.target.value;

        setValue(words);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          search(words);
        }, TYPING_PAUSE_MS);
      }}
    />
  );
}
