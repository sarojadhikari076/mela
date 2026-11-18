import { Skeleton } from '@heroui/react';
import { useTranslations } from 'next-intl';

export default function Loading() {
  const t = useTranslations('tickets');

  return (
    <main
      aria-busy="true"
      aria-label={t('loading')}
      className="mx-auto flex w-full max-w-site flex-col gap-8 px-4 py-6 sm:px-8 sm:py-10"
      role="status"
    >
      <Skeleton className="aspect-[5/2] max-h-96 w-full rounded-lg" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-64 rounded-md" />
        <Skeleton className="h-12 w-3/4 rounded-md" />
        <Skeleton className="h-6 w-1/2 rounded-md" />
      </div>
      <Skeleton className="h-64 w-full rounded-lg" />
    </main>
  );
}
