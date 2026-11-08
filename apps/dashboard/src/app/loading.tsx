import { Spinner } from '@heroui/react';

export default function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center" id="main">
      <Spinner aria-label="Loading" />
    </main>
  );
}
