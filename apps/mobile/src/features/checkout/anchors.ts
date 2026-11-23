import type { RefObject } from 'react';
import type { LayoutChangeEvent, ScrollViewInstance } from 'react-native';

import type { FieldError } from './checkout-form';

/** The parts of checkout a problem can sit in, top to bottom. */
export type Anchor = 'buyer' | 'sms' | 'questions' | 'attendees' | 'address' | 'age';

/** Which part of the page each field is in. */
export function anchorOf(field: FieldError['field']): Anchor {
  if (field === 'wantsSms' || field === 'phone') {
    return 'sms';
  }

  if (field === 'ageConfirmed') {
    return 'age';
  }

  if (field.startsWith('answers.')) {
    return 'questions';
  }

  if (field.startsWith('attendees.')) {
    return 'attendees';
  }

  return ['addressLine1', 'city', 'postcode'].includes(field) ? 'address' : 'buyer';
}

/** A little of what comes before a part stays in view above it. */
const ABOVE = 24;

/** Where each part of checkout sits in its scroll view, measured as it lays out. */
export type AnchorTops = Map<Anchor, number>;

/** A part's `onLayout`, which notes where it sits. */
export function measure(tops: AnchorTops, anchor: Anchor) {
  return ({ nativeEvent }: LayoutChangeEvent) => {
    tops.set(anchor, nativeEvent.layout.y);
  };
}

/**
 * Takes the buyer to a part of checkout, so Pay can show the first problem even when it's a
 * checkbox no keyboard can focus.
 */
export function scrollToAnchor(
  scroll: RefObject<ScrollViewInstance | null>,
  tops: AnchorTops,
  anchor: Anchor,
): void {
  const top = tops.get(anchor);

  if (top !== undefined) {
    scroll.current?.scrollTo({ y: Math.max(top - ABOVE, 0), animated: true });
  }
}
