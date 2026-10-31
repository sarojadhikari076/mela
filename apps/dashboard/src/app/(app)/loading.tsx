import { Skeleton } from '@heroui/react';

export default function Loading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-8">
      <Skeleton className="h-16 w-64 rounded-lg" />
      <Skeleton className="h-48 rounded-3xl" />
    </div>
  );
}
