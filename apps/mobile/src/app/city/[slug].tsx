import { useLocalSearchParams } from 'expo-router';

import { ProfileScreen } from '../../features/discover/profile-screen';

/** The city's page, by its slug, from an event or a storefront link (decision 1038). */
export default function CityRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return <ProfileScreen kind="city" slug={slug} />;
}
