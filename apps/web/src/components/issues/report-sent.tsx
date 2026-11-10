'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { buttonVariants, Heading, Paragraph } from '@heroui/react';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useRef } from 'react';

export type SentProps = { reference: string; slug: string };

export function Sent({ reference, slug }: SentProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <CircleCheck aria-hidden className="size-8 text-success" />
      <Heading level={1} ref={heading} className="text-2xl outline-none sm:text-3xl" tabIndex={-1}>
        Report sent
      </Heading>
      <Paragraph>
        Your reference is <strong className="font-mono">{reference}</strong>. We’ve emailed you a
        private link to follow it, where you’ll see the organiser’s replies and can add anything you
        remember.
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        No email in a few minutes? Check your spam folder, or quote your reference at the
        information point.
      </Paragraph>
      <Link
        className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
        href={`/e/${slug}` as Route}
      >
        Back to the event
      </Link>
    </div>
  );
}
