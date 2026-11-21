import { Text } from '@mela/native/text';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { openSettings } from 'expo-linking';
import { Button } from 'heroui-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

/** The same code seen again this soon after its verdict is the same ticket still in view. */
const SAME_CODE_MS = 2000;

export type CodeReaderProps = {
  /** While a verdict is on screen or a scan is out, codes are ignored. */
  isPaused: boolean;
  onCode: (code: string) => void;
};

/**
 * The phone's camera, reading QR codes continuously (doc 23's scanner; decision 1005). Expo's own
 * camera until the spike on two real phones decides between it and VisionCamera (decision 971):
 * this is the one component that would change.
 */
export function CodeReader({ isPaused, onCode }: CodeReaderProps) {
  const t = useTranslations('door.camera');
  const [permission, ask] = useCameraPermissions();
  const [isTorchOn, setIsTorchOn] = useState(false);
  const last = useRef<{ code: string; at: number } | null>(null);

  if (!permission) {
    return <View className="h-72 rounded-2xl bg-surface" />;
  }

  if (!permission.granted) {
    return (
      <View className="h-72 items-center justify-center gap-3 rounded-2xl bg-surface p-6">
        <Text className="text-center text-sm text-muted">
          {permission.canAskAgain ? t('needed') : t('denied')}
        </Text>
        <Button
          onPress={() => {
            if (permission.canAskAgain) {
              void ask();
            } else {
              void openSettings();
            }
          }}
          size="sm"
          variant="secondary"
        >
          {permission.canAskAgain ? t('allow') : t('openSettings')}
        </Button>
      </View>
    );
  }

  return (
    <View className="h-72 overflow-hidden rounded-2xl bg-black">
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        enableTorch={isTorchOn}
        facing="back"
        onBarcodeScanned={
          isPaused
            ? undefined
            : ({ data }) => {
                const now = Date.now();
                const seen = last.current;

                if (seen?.code === data && now - seen.at < SAME_CODE_MS) {
                  return;
                }

                last.current = { code: data, at: now };
                onCode(data);
              }
        }
        style={{ flex: 1 }}
      />
      <Button
        accessibilityLabel={t('torch')}
        className="absolute right-3 bottom-3"
        onPress={() => {
          setIsTorchOn((on) => !on);
        }}
        size="sm"
        variant={isTorchOn ? 'primary' : 'tertiary'}
      >
        {t('torch')}
      </Button>
    </View>
  );
}
