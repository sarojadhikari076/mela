'use client';

import { SearchField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

import { useList } from './list-scope';

const SEARCH_DELAY_MS = 300;

export type ListSearchProps = { label: string };

/** Typing waits for a pause, so a word isn't one server render per letter. */
export function ListSearch({ label }: ListSearchProps) {
  const { params, replace } = useList();
  const current = params.get('q') ?? '';
  const [text, setText] = useState(current);
  const [seen, setSeen] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The address can change without typing, through Clear filters or the back button.
  if (current !== seen) {
    setSeen(current);
    setText(current);
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  function type(value: string) {
    setText(value);
    clearTimeout(timer.current);
    // `replace`, because each pause in a word would otherwise be its own history entry. The scope
    // reads the live address when this fires, so a filter chosen inside the wait isn't dropped.
    timer.current = setTimeout(() => {
      replace({ q: value.trim() === '' ? null : value.trim() });
    }, SEARCH_DELAY_MS);
  }

  return (
    <SearchField
      aria-label={label}
      // Fills whatever the toolbar hands it; the cap is on that wrapper, not here.
      className="w-full min-w-0"
      value={text}
      onChange={type}
    >
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={label} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
