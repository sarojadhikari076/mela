import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { openSettings } from 'expo-linking';
import { Card, cn, PressableFeedback } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

/** The same code seen again this soon after its verdict is the same ticket still in view. */
const SAME_CODE_MS = 2000;

export type CodeReaderProps = {
  /** While a verdict is on screen or a scan is out, codes are ignored. */
  isPaused: boolean;
  onCode: (code: string) => void;
};

/** Where each corner of the viewfinder sits, and which two of its edges it draws. */
const CORNERS = [
  'left-0 top-0 rounded-tl-3xl border-l-4 border-t-4',
  'right-0 top-0 rounded-tr-3xl border-r-4 border-t-4',
  'bottom-0 left-0 rounded-bl-3xl border-b-4 border-l-4',
  'bottom-0 right-0 rounded-br-3xl border-b-4 border-r-4',
] as const;

/** Four corners round the middle of the picture: where to hold the code. Decorative. */
function Viewfinder() {
  return (
    <View
      accessibilityElementsHidden
      className="absolute inset-0 items-center justify-center"
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <View className="aspect-square w-3/5 max-w-64">
        {CORNERS.map((corner) => (
          <View className={cn('absolute size-10 border-white', corner)} key={corner} />
        ))}
      </View>
    </View>
  );
}

type TorchProps = { isOn: boolean; onToggle: () => void };

/** The torch, round and over the picture's corner, lit while it's on: for a dark gate. */
function Torch({ isOn, onToggle }: TorchProps) {
  const t = useTranslations('door.camera');

  return (
    <PressableFeedback
      accessibilityLabel={t('torch')}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      animation={{ scale: { value: 0.92 } }}
      className={cn(
        'absolute bottom-4 right-4 size-12 items-center justify-center rounded-full',
        isOn ? 'bg-accent' : 'bg-black/50',
      )}
      hitSlop={6}
      onPress={onToggle}
    >
      {/* White in either theme: it sits on the camera's picture, or on the accent once lit. */}
      <Icon name="torch" size={20} tone="accent-foreground" />
    </PressableFeedback>
  );
}

type AskForCameraProps = {
  /** Whether the phone will still ask; null until it has said whether the camera may be used. */
  canAskAgain: boolean | null;
  onAsk: () => void;
};

/** Before the phone has said whether the camera may be used, or after it said no. */
function AskForCamera({ canAskAgain, onAsk }: AskForCameraProps) {
  const t = useTranslations('door.camera');

  if (canAskAgain === null) {
    return <View className="flex-1 rounded-3xl bg-black" style={{ borderCurve: 'continuous' }} />;
  }

  return (
    <Card className="flex-1 justify-center p-0">
      <EmptyState
        action={{
          label: canAskAgain ? t('allow') : t('openSettings'),
          icon: canAskAgain ? 'camera' : 'settings',
          onPress: () => {
            if (canAskAgain) {
              onAsk();
            } else {
              void openSettings();
            }
          },
        }}
        icon="camera"
        title={canAskAgain ? t('needed') : t('denied')}
      />
    </Card>
  );
}

/**
 * The phone's camera, reading QR codes continuously (doc 23's scanner; decision 1005), filling
 * the door's screen with a viewfinder to aim at and the torch in reach. Expo's own camera until
 * the spike on two real phones decides between it and VisionCamera (decision 971): this is the
 * one component that would change.
 */
export function CodeReader({ isPaused, onCode }: CodeReaderProps) {
  const [permission, ask] = useCameraPermissions();
  const [isTorchOn, setIsTorchOn] = useState(false);
  const last = useRef<{ code: string; at: number } | null>(null);

  // Reading starts again after a verdict with the same guest often still holding up the code it
  // was about, so its window starts again too (decision 1063), rather than counting from when the
  // code was first read and showing that guest a false "already admitted".
  useEffect(() => {
    if (!isPaused && last.current) {
      last.current = { ...last.current, at: Date.now() };
    }
  }, [isPaused]);

  if (!permission?.granted) {
    return (
      <AskForCamera
        canAskAgain={permission ? permission.canAskAgain : null}
        onAsk={() => {
          void ask();
        }}
      />
    );
  }

  return (
    <View
      className="flex-1 overflow-hidden rounded-3xl bg-black"
      style={{ borderCurve: 'continuous' }}
    >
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
      <Viewfinder />
      <Torch
        isOn={isTorchOn}
        onToggle={() => {
          setIsTorchOn((on) => !on);
        }}
      />
    </View>
  );
}
