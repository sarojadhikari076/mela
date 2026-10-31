import { Spinner } from '@heroui/react';

export default function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <Spinner aria-label="Loading" />
    </main>
  );
}
