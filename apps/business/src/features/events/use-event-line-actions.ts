import { roleCan, type OrganizationRole } from '@mela/contracts';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useLocale } from 'use-intl';

import type { EventLineActions } from './events-screen';
import { publicEventUrl } from './public-url';

/**
 * What an event's line on the Events tab reaches (decision 1082), each as its own page does and
 * only for a role that may: the door and the box office to read, its settings to change, and its
 * public page, which anyone may open or share.
 */
export function useEventLineActions(role: OrganizationRole | undefined): EventLineActions {
  const router = useRouter();
  const language = useLocale();
  const can = (action: 'read' | 'write', subject: 'Checkin' | 'BoxOffice' | 'Event') =>
    role !== undefined && roleCan(role, action, subject);

  return {
    onDoor: can('read', 'Checkin')
      ? (eventId) => {
          router.push({ pathname: '/event-door', params: { eventId } });
        }
      : undefined,
    onBoxOffice: can('read', 'BoxOffice')
      ? (eventId) => {
          router.push({ pathname: '/event-box-office', params: { eventId } });
        }
      : undefined,
    onEdit: can('write', 'Event')
      ? (eventId) => {
          router.push({ pathname: '/event-settings', params: { eventId } });
        }
      : undefined,
    onSeePage: (event) => {
      void openURL(publicEventUrl(event.slug, language));
    },
    onShare: (event) => {
      void Share.share({ message: event.name, url: publicEventUrl(event.slug, language) });
    },
  };
}
