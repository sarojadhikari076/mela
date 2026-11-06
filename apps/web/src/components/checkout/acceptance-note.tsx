import { Paragraph } from '@heroui/react';
import NextLink from 'next/link';

const LINK = 'underline underline-offset-4 hover:no-underline';

/**
 * Shown at the moment a buyer commits, which is the Pay button on a paid order and Get tickets on
 * a free one. The organiser's refund policy is already on the event page and in the summary, so
 * this points at it rather than repeating it.
 */
export function AcceptanceNote() {
  return (
    <Paragraph size="sm" className="text-center text-pretty text-muted">
      By continuing you agree to the{' '}
      <NextLink className={LINK} href="/terms">
        ticket terms
      </NextLink>
      , the{' '}
      <NextLink className={LINK} href="/privacy">
        privacy notice
      </NextLink>{' '}
      and the organiser&rsquo;s refund policy. A ticket is for a dated event, so there is no 14-day
      right to change your mind.
    </Paragraph>
  );
}
