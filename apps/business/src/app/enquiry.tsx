import { Stack, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { ScrollView } from 'react-native';
import { useTranslations } from 'use-intl';

import { useLogEnquiry } from '../features/calendar/log-enquiry';
import { EnquiryForm } from '../shared/enquiry-form';
import { useActiveOrganisation } from '../shared/organisations';
import { SheetCancel } from '../shared/sheet-cancel';

/**
 * A family logged from a call with no date yet (doc 22, P1d; decision 997): a page sheet from the
 * Bookings tab. A date is held from the booking, or from a free slot on the calendar.
 */
export default function EnquiryRoute() {
  const t = useTranslations('bookings.booking');
  const router = useRouter();
  const { toast } = useToast();
  const { organisation } = useActiveOrganisation();
  const logEnquiry = useLogEnquiry(organisation?.id ?? '');

  return (
    <>
      <Stack.Screen options={{ title: t('logTitle') }} />
      <SheetCancel />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="gap-6 p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <EnquiryForm
          onSend={async (values) => {
            const problem = await logEnquiry(values);

            if (problem === null) {
              toast.show({ variant: 'success', label: t('logged') });
              router.back();
            }

            return problem;
          }}
          send={t('log')}
        />
      </ScrollView>
    </>
  );
}
