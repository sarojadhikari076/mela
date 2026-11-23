import { timeZoneLabel, type Membership } from '@mela/contracts';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { useTranslations } from 'use-intl';

import { GeneralForm, type GeneralFormProps } from './general-form';

export type GeneralScreenProps = Omit<GeneralFormProps, 'organisation'> & {
  organisation: Membership;
  /** An owner or an admin, who change these; anyone else reads them. */
  canEdit: boolean;
  /** The storefront's host, before the page address. */
  pageHost: string;
};

/**
 * Settings › Organisation › General (decision 1019): the form for whoever may change it, the facts
 * for everyone else, and the page address apart, as it never follows the name: every link to the
 * page would break.
 */
export function GeneralScreen({ organisation, canEdit, pageHost, ...form }: GeneralScreenProps) {
  const t = useTranslations('orgGeneral');
  const offers = useTranslations('offers');
  const currencies = useTranslations('currencies');
  const names = useTranslations('countryNames');

  return (
    <SettingsPage>
      {canEdit ? (
        <GeneralForm organisation={organisation} {...form} />
      ) : (
        <Section footer={t('readOnly')} title={t('title')}>
          <ListCard look="inset">
            <ListRow title={t('name')} value={organisation.name} />
            <ListRow title={offers('label')} value={offers(`options.${organisation.offers}`)} />
            <ListRow title={t('country')} value={names(organisation.country)} />
            <ListRow title={t('currency')} value={currencies(organisation.currency)} />
            <ListRow title={t('timezone')} value={timeZoneLabel(organisation.timeZone)} />
          </ListCard>
        </Section>
      )}
      <ListCard look="inset">
        <ListRow subtitle={`${pageHost}/o/${organisation.slug}`} title={t('webAddress')} />
      </ListCard>
    </SettingsPage>
  );
}
