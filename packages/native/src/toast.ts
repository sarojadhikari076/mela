import * as Haptics from 'expo-haptics';
import { useToast as useHeroUiToast } from 'heroui-native';
import { useMemo } from 'react';

/** How each kind of toast feels in the hand, as iOS's own confirmations and refusals do. */
const FEEL = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  danger: Haptics.NotificationFeedbackType.Error,
} as const;

type Toaster = ReturnType<typeof useHeroUiToast>;

const isFelt = (variant: unknown): variant is keyof typeof FEEL =>
  typeof variant === 'string' && variant in FEEL;

/**
 * HeroUI Native's toasts with the phone's own feedback (decision 1082): a saved change taps as
 * it's said, a refusal buzzes, so the hand knows before the eye reads it. Everything else is
 * HeroUI's: the toast, its queue, `isToastVisible`, read lazily so only a reader re-renders.
 */
export function useToast(): Toaster {
  const context = useHeroUiToast();
  const { toast } = context;
  const felt = useMemo(
    () => ({
      ...toast,
      show: (options: Parameters<Toaster['toast']['show']>[0]) => {
        const variant =
          typeof options === 'object' && 'variant' in options ? options.variant : undefined;

        if (isFelt(variant)) {
          void Haptics.notificationAsync(FEEL[variant]).catch(() => undefined);
        }

        return toast.show(options);
      },
    }),
    [toast],
  );

  return useMemo(
    () => Object.assign(Object.create(context) as Toaster, { toast: felt }),
    [context, felt],
  );
}
