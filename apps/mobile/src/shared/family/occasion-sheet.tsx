import { FormSheet } from '@mela/native/ui/form-sheet';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import { useAccessIn } from './use-family';
import { useHomeFunctions } from './use-occasions';

/** What a function's sheet hands its form: the function. */
export type OccasionSheetArgs = { occasionId: string };

type OccasionSheetProps = {
  title: string;
  children: (args: OccasionSheetArgs) => ReactNode;
};

/**
 * A short form over a function planned on Mela (decision 1117), as a fitted sheet: its title and
 * close, and the form once the account is known to open the function, as the page under it found.
 */
export function OccasionSheet({ title, children }: OccasionSheetProps) {
  const common = useTranslations('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const access = useAccessIn(useHomeFunctions(), id);

  return (
    <FormSheet
      closeLabel={common('cancel')}
      onClose={() => {
        router.back();
      }}
      title={title}
    >
      {access === 'found' && children({ occasionId: id })}
    </FormSheet>
  );
}
