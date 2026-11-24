import { downloadFromApi, type ApiFileRequest } from '@mela/native/files';
import { useToast } from '@mela/native/toast';
import { shareAsync } from 'expo-sharing';
import { useState } from 'react';

import { API_URL } from '../lib/config';

import { auth, IDENTITY } from './session';

/**
 * A PDF the API makes, such as an order's tickets, fetched as it's asked for and handed to the
 * share sheet: into Files, WhatsApp or the printer. One that can't be made says so in `failed`;
 * closing the share sheet is no fault.
 */
export function useSharePdf(failed: string) {
  const { toast } = useToast();
  const [isBusy, setIsBusy] = useState(false);

  async function share(request: ApiFileRequest): Promise<void> {
    setIsBusy(true);

    const file = await downloadFromApi(
      { baseUrl: API_URL, client: IDENTITY, cookie: () => auth.getCookie() },
      request,
    ).catch(() => null);

    setIsBusy(false);

    if (file === null) {
      toast.show({ variant: 'danger', label: failed });
      return;
    }

    await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }).catch(
      () => undefined,
    );
  }

  return { isBusy, share };
}
