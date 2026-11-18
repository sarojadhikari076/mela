'use client';

import { ArrowRotateRight } from '@gravity-ui/icons';
import { Alert, Button } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { startTransition, useEffect, useState } from 'react';

import { OverviewSkeleton } from '../skeletons';

import { SidebarProvider } from './sidebar-state';
import { TopBar } from './top-bar';

/** Waits between automatic retries, doubling up to half a minute. */
const FIRST_WAIT_MS = 4_000;
const LONGEST_WAIT_MS = 30_000;

/**
 * The shell while the API can't say who is signed in (UX-13): the frame stays, with a banner
 * that retries by itself and a button to retry now, rather than the root error page.
 */
export function ShellUnavailable() {
  const t = useTranslations('errors.unreachable');
  const router = useRouter();
  const [wait, setWait] = useState(FIRST_WAIT_MS);

  function retry() {
    startTransition(() => {
      router.refresh();
    });
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      startTransition(() => {
        router.refresh();
      });
      setWait((current) => Math.min(current * 2, LONGEST_WAIT_MS));
    }, wait);

    return () => {
      clearTimeout(timer);
    };
  }, [router, wait]);

  return (
    <SidebarProvider defaultCollapsed={false}>
      <div className="flex h-dvh flex-col">
        <TopBar />
        <main
          className="@container/page flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 lg:p-6"
          id="main"
        >
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{t('title')}</Alert.Title>
              <Alert.Description>{t('body')}</Alert.Description>
            </Alert.Content>
            <Button size="sm" variant="secondary" onPress={retry}>
              <ArrowRotateRight aria-hidden />
              {t('retry')}
            </Button>
          </Alert>
          <OverviewSkeleton />
        </main>
      </div>
    </SidebarProvider>
  );
}
