import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export type FrameProps = {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Frame({ title, aside, children, className = '' }: FrameProps) {
  return (
    <figure
      className={`overflow-hidden rounded-xl border border-separator bg-surface text-surface-foreground ${className}`}
    >
      <figcaption className="flex items-center justify-between gap-3 border-b border-separator px-4 py-3 text-sm font-semibold">
        {title}
        {aside}
      </figcaption>
      {children}
    </figure>
  );
}

export function LiveDot() {
  const t = useTranslations('marketing.common');

  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex size-2 rounded-full bg-success" />
      </span>
      {t('live')}
    </span>
  );
}

export type PhoneFrameProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * A phone, drawn as a rounded screen with a thick bezel: the door app's shape, and the checkout's
 * and the SMS's, so the three phone figures read as one device.
 */
export function PhoneFrame({ label, children, className = '' }: PhoneFrameProps) {
  return (
    <figure
      aria-label={label}
      className={`mx-auto flex aspect-[9/17] w-full max-w-[17rem] flex-col overflow-hidden rounded-[2.25rem] border-[6px] border-default bg-background text-foreground ${className}`}
    >
      {children}
    </figure>
  );
}
