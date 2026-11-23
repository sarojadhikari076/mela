import { useLocalSearchParams } from 'expo-router';

import { ProfileScreen } from '../../features/discover/profile-screen';

/** The artist's page, by its slug, from an event or a storefront link (decision 1038). */
export default function ArtistRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return <ProfileScreen kind="artist" slug={slug} />;
}
