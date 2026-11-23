import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Spinner } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { PageScroll } from '../../shared/page-frame';

export type MyDataScreenProps = {
  isDownloading: boolean;
  onDownload: () => void;
  onDelete: () => void;
};

/**
 * Account › Your data (doc 23's B6; decision 1048): a copy of everything Mela holds about the
 * account and the contacts it proved, and closing the account, which Apple asks to be inside the
 * app. The storefront's My data does both for a buyer with no account.
 */
export function MyDataScreen({ isDownloading, onDownload, onDelete }: MyDataScreenProps) {
  const t = useTranslations('myData');

  return (
    <PageScroll>
      <Section footer={t('copyNote')} title={t('copyTitle')}>
        <ListCard inset="leading" look="inset">
          <ListRow
            leading={<IconTile name="document" />}
            onPress={isDownloading ? undefined : onDownload}
            pressOpens="action"
            subtitle={t('copyHint')}
            title={t('copy')}
            trailing={isDownloading ? <Spinner size="sm" /> : undefined}
          />
        </ListCard>
      </Section>
      <Section footer={t('deleteNote')} title={t('deleteTitle')}>
        <ListCard inset="leading" look="inset">
          <ListRow
            isDestructive
            leading={<IconTile name="delete" tone="danger" />}
            onPress={onDelete}
            pressOpens="page"
            title={t('delete')}
          />
        </ListCard>
      </Section>
    </PageScroll>
  );
}
