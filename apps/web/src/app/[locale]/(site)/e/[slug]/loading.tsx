import { Skeleton } from '@heroui/react';
import { useTranslations } from 'next-intl';

/** Shaped like `EventPage`, measured the same way, so nothing moves when the event arrives. */
export default function Loading() {
  const t = useTranslations('tickets');

  return (
    <main aria-busy="true" aria-label={t('loading')} className="@container w-full" role="status">
      <div className="mx-auto grid w-full max-w-site grid-cols-1 gap-10 px-4 pt-0 pb-6 @medium:px-8 @medium:py-10 @expanded:grid-cols-[minmax(0,7fr)_minmax(20rem,5fr)] @expanded:items-start">
        <div className="flex flex-col gap-6 @expanded:col-span-2">
          <Skeleton className="-mx-4 aspect-video rounded-none @medium:mx-0 @medium:aspect-[2/1] @medium:rounded-lg @expanded:aspect-[5/2] @expanded:max-h-[min(24rem,45svh)]" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5 w-64 rounded-md" />
            <Skeleton className="h-12 w-3/4 rounded-md" />
            <Skeleton className="h-6 w-1/2 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-64 w-full rounded-lg @expanded:col-start-2 @expanded:row-start-2" />
        <Skeleton className="h-48 w-full rounded-lg @expanded:col-start-1 @expanded:row-start-2" />
      </div>
    </main>
  );
}
