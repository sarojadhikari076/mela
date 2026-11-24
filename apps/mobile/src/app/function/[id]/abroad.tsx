import type { BlessingView } from '@mela/contracts';
import { showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import {
  addSagunQr,
  decideBlessing,
  removeSagunQr,
  saveAbroad,
  type SettingsAnswer,
} from '../../../features/abroad/abroad-api';
import { AbroadHostScreen } from '../../../features/abroad/abroad-host-screen';
import { WEB_URL } from '../../../lib/config';
import {
  abroadSettingsQuery,
  familyBookingQuery,
  familyKeys,
} from '../../../shared/family/family-api';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';

/** The page's actions: each answers with the whole page, which the screen then follows. */
function useAbroadActions({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('abroad.host');
  const words = useTranslations('common');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const [isQrBusy, setQrBusy] = useState(false);
  const host = { proof, bookingId };

  const apply = (answer: SettingsAnswer): string | null => {
    if ('refused' in answer) {
      return problemWords(answer.refused);
    }

    queryClient.setQueryData(familyKeys.abroad(proof.phone, bookingId), answer.settings);

    return null;
  };

  const say = (problem: string | null) => {
    if (problem !== null) {
      toast.show({ variant: 'danger', label: problem });
    }
  };

  return {
    isQrBusy,
    save: async (input: Parameters<typeof saveAbroad>[1]) => apply(await saveAbroad(host, input)),
    addQr: async () => {
      setQrBusy(true);

      const added = await addSagunQr(host);

      setQrBusy(false);

      if ('settings' in added) {
        apply(added);
      } else if (added.why !== 'cancelled') {
        say(t(added.why === 'unsuitable' ? 'qr.failed' : 'qr.notSent'));
      }
    },
    removeQr: async () => {
      say(apply(await removeSagunQr(host)));
    },
    openBlessing: (blessing: BlessingView) => {
      const decide = (status: 'SHOWN' | 'HIDDEN') => async () => {
        say(apply(await decideBlessing(host, blessing.id, status)));
      };

      showMenu({
        title: blessing.name,
        message: blessing.message,
        cancel: words('cancel'),
        actions: [
          ...(blessing.status === 'SHOWN'
            ? []
            : [{ label: t('blessings.show'), onPress: () => void decide('SHOWN')() }]),
          ...(blessing.status === 'HIDDEN'
            ? []
            : [
                {
                  label: t('blessings.hide'),
                  isDestructive: true,
                  onPress: () => void decide('HIDDEN')(),
                },
              ]),
        ],
      });
    },
  };
}

function Abroad({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('abroad.host');
  const occasions = useTranslations('family.occasion');
  const router = useRouter();
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const settings = useQuery({
    ...abroadSettingsQuery(proof, bookingId),
    enabled: booking.data?.access.role === 'HOST',
  });
  const actions = useAbroadActions({ proof, bookingId });
  const key = settings.data?.key ?? null;
  const link = key === null ? null : `${WEB_URL}/ne/a/${key}`;

  if (booking.data && booking.data.access.role !== 'HOST') {
    return <FamilyRefused title={t('notHost')} />;
  }

  return (
    <FamilyLoading query={booking}>
      <FamilyLoading query={settings}>
        {booking.data && settings.data && (
          <AbroadHostScreen
            booking={booking.data}
            isQrBusy={actions.isQrBusy}
            link={link}
            onAddQr={() => void actions.addQr()}
            onOpenBlessing={actions.openBlessing}
            onRemoveQr={() => void actions.removeQr()}
            onSave={actions.save}
            onShare={() => {
              void Share.share({
                message: t('shareText', {
                  family: booking.data.familyName,
                  occasion: occasions(booking.data.occasion),
                  link: link ?? '',
                }),
              });
            }}
            onShareScreen={() => {
              void Share.share({ message: t('screenText', { link: `${link ?? ''}/screen` }) });
            }}
            onView={() => {
              if (key !== null) {
                router.push({ pathname: '/abroad/[key]', params: { key } });
              }
            }}
            settings={settings.data}
          />
        )}
      </FamilyLoading>
    </FamilyLoading>
  );
}

/** The host's page from abroad, for the host alone (decision 958). */
export default function FunctionAbroadRoute() {
  return <FunctionPage page={Abroad} />;
}
