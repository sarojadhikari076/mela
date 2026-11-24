import { useToast } from '@mela/native/toast';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { MyDataScreen } from '../features/rights/my-data-screen';
import { shareMyData } from '../features/rights/rights-api';

/** Account › Your data: a copy, and closing the account (decision 1048). */
export default function MyDataRoute() {
  const t = useTranslations('myData');
  const router = useRouter();
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <MyDataScreen
        isDownloading={isDownloading}
        onDelete={() => {
          router.push('/delete-account');
        }}
        onDownload={() => {
          setIsDownloading(true);
          void shareMyData(t('fileName'))
            .then((isShared) => {
              if (!isShared) {
                toast.show({ variant: 'danger', label: t('copyFailed') });
              }
            })
            .finally(() => {
              setIsDownloading(false);
            });
        }}
      />
    </>
  );
}
