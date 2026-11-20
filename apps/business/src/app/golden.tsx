import { goldenDifferences } from '@mela/i18n';
import golden from '@mela/i18n/golden.json';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Redirect } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ScrollView, View } from 'react-native';

/**
 * `@mela/i18n` worked out on Hermes against what Node wrote (doc 23's Testing, decision 994): open
 * `melabusiness://golden` on a simulator and an emulator, on every SDK upgrade. Development builds
 * only, and in English: it's a check for whoever builds the app, not a screen for staff.
 */
export default function GoldenRoute() {
  const differences = useMemo(() => goldenDifferences(golden), []);
  const total = Object.keys(golden).length;

  // Printed to Metro's terminal too, whole, for whoever is fixing what differs.
  useEffect(() => {
    // eslint-disable-next-line no-console -- reporting is this developer tool's job.
    console.log(`golden: ${JSON.stringify({ total, differences })}`);
  }, [total, differences]);

  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-4 p-6">
        <Text
          accessibilityRole="header"
          className="text-2xl font-bold text-foreground"
          testID="golden"
        >
          {differences.length === 0
            ? `All ${String(total)} cases match on Hermes`
            : `${String(differences.length)} of ${String(total)} cases differ on Hermes`}
        </Text>
        {differences.map(({ name, expected, actual }) => (
          <View className="gap-1" key={name}>
            <Text className="font-semibold text-foreground">{name}</Text>
            <Text className="text-muted">{`Node:   ${expected}`}</Text>
            <Text className="text-danger">{`Hermes: ${actual ?? '(none)'}`}</Text>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}
