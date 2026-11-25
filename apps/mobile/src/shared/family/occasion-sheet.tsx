import { FormSheet } from '@mela/native/ui/form-sheet';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';

import type { FamilyProof } from './kept-proofs';
import { useHomeFunctions } from './use-occasions';

/** What a function's sheet hands its form: the function, and the number on this phone that opens it. */
export type OccasionSheetArgs = { occasionId: string; proof: FamilyProof };

type OccasionSheetProps = {
  title: string;
  children: (args: OccasionSheetArgs) => ReactNode;
};

/**
 * A short form over a function planned on Mela (decision 1117), as a fitted sheet: its title and
 * close, and the form once the number that opens the function is known, as the page under it found.
 */
export function OccasionSheet({ title, children }: OccasionSheetProps) {
  const common = useTranslations('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const found = useHomeFunctions().functions.find((each) => each.id === id);

  return (
    <FormSheet
      closeLabel={common('cancel')}
      onClose={() => {
        router.back();
      }}
      title={title}
    >
      {found && children({ occasionId: id, proof: found.proof })}
    </FormSheet>
  );
}
