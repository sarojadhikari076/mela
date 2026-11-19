import { Paragraph } from '@heroui/react';
import type { LookupContactInput } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { contactShown } from './lookup-contact';

export type CodeSentProps = { contact: LookupContactInput };

/** Said once, above whichever code field is on screen. */
export function CodeSent({ contact }: CodeSentProps) {
  const t = useTranslations('myData');
  const strong = (chunks: React.ReactNode) => (
    <span className="font-medium text-foreground">{chunks}</span>
  );

  return (
    <Paragraph size="sm" className="text-muted">
      {'phone' in contact
        ? t.rich('codeSentSms', { phone: contactShown(contact), strong })
        : t.rich('codeSent', { email: contactShown(contact), strong })}
    </Paragraph>
  );
}
