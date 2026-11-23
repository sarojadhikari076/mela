import { useLocalSearchParams } from 'expo-router';

import { ProfileScreen } from '../../features/discover/profile-screen';

/** The venue's page, by its slug, from an event or a storefront link (decision 1038). */
export default function VenueRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return <ProfileScreen kind="venue" slug={slug} />;
}
