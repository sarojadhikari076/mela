import type { ReactNode } from 'react';

import { SectionHeading } from './layout';

export type FeatureRowProps = {
  index: string;
  eyebrow: string;
  title: ReactNode;
  children: ReactNode;
  visual: ReactNode;
  link?: ReactNode;
  flip?: boolean;
};

export function FeatureRow({
  index,
  eyebrow,
  title,
  children,
  visual,
  link,
  flip = false,
}: FeatureRowProps) {
  return (
    <section className="grid grid-cols-1 items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
      <div className={`flex flex-col gap-5 ${flip ? 'lg:order-2' : ''}`}>
        <SectionHeading eyebrow={eyebrow} index={index} title={title} />
        <div className="flex max-w-xl flex-col gap-4 text-lg text-pretty text-muted">
          {children}
        </div>
        {link}
      </div>
      <div className={`reveal ${flip ? 'lg:order-1' : ''}`}>{visual}</div>
    </section>
  );
}
