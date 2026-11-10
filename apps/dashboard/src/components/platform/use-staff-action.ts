'use client';

import { toast } from '@heroui/react';
import { attempt } from '@mela/api-client';
import { useRouter } from 'next/navigation';

export const UNREACHABLE =
  "We couldn't reach the server, so nothing changed. Try again in a moment.";

/** Runs one staff action. Resolves to the API's words when it's refused, or null. */
export async function run(request: () => Promise<{ response?: Response; error?: unknown }>) {
  const result = await attempt(request, UNREACHABLE);

  return result.ok ? null : result.message;
}

/** After a change, the page's server data is read again, so every figure agrees. */
export function useDone() {
  const router = useRouter();

  return (message: string) => {
    toast.success(message);
    router.refresh();
  };
}
