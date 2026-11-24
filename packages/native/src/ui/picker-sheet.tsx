import { BottomSheet, LinkButton, type BottomSheetRef } from 'heroui-native';
import type { ReactNode, Ref, RefObject } from 'react';
import { Platform, View, type ScrollViewInstance } from 'react-native';

export type { BottomSheetRef as PickerSheetRef } from 'heroui-native';

/**
 * How a picker's or a menu's sheet treats the page behind it. On iOS it is blurred rather than
 * only dimmed (decision 1082), as HeroUI Pro's sheets and iOS's own pickers set what's chosen from
 * apart from where it goes. Android keeps Material's scrim, as its form sheets do (decision 1083):
 * the sheet library's Android blur at iOS's strength leaves nothing of the page to recognise, and
 * where the phone can't blur (Android 11 and earlier, battery saver, many budget phones) it paints
 * the page over in solid grey. Spread onto a `BottomSheet`.
 */
export const BLURRED_BACKDROP =
  Platform.OS === 'ios' ? ({ dimBlur: 'system-ultra-thin-material', dimOpacity: 1 } as const) : {};

type PickerSheetProps = {
  ref: Ref<BottomSheetRef>;
  title: string;
  /** "Done", in the app's words: HeroUI's sheet is drawn by the OS, but its words are ours. */
  doneLabel: string;
  /** Called as Done is pressed, before the sheet goes. */
  onDone?: () => void;
  /** As the sheet goes, by Done or a drag down. */
  onDismiss?: () => void;
  /** At the bar's start, such as Clear; nothing by default. */
  action?: ReactNode;
  /** A list that scrolls: the sheet opens at most of the screen, its list dragging with it. */
  scrollableRef?: RefObject<ScrollViewInstance | null>;
  children: ReactNode;
};

/**
 * A choice made in a sheet (decision 1080), as HeroUI Pro's pickers and iOS's own present one: the
 * OS's own sheet, sized to what it holds or most of the screen for a list, its title centred in a
 * bar with Done at the end and an action such as Clear at the start. The picker's own parts go in
 * it: a calendar, a time, a list to tick.
 */
export function PickerSheet({
  ref,
  title,
  doneLabel,
  onDone,
  onDismiss,
  action,
  scrollableRef,
  children,
}: PickerSheetProps) {
  const isTall = scrollableRef !== undefined;

  return (
    <BottomSheet
      {...BLURRED_BACKDROP}
      detents={isTall ? [0.8] : ['auto']}
      onDidDismiss={onDismiss}
      ref={ref}
      scrollableRef={scrollableRef}
      style={isTall ? { flex: 1 } : undefined}
    >
      <BottomSheet.Content className={isTall ? 'flex-1 px-0' : 'px-0'}>
        <BottomSheet.Header
          className="min-h-11 flex-row items-center justify-between gap-3 px-5 pb-2"
          isSticky
        >
          <View className="min-w-16 items-start">{action}</View>
          <BottomSheet.Title
            className="flex-1 text-center text-lg font-semibold text-foreground"
            numberOfLines={1}
          >
            {title}
          </BottomSheet.Title>
          <View className="min-w-16 items-end">
            <LinkButton
              onPress={() => {
                onDone?.();
                if (typeof ref === 'object' && ref !== null) {
                  void ref.current?.dismiss();
                }
              }}
            >
              <LinkButton.Label className="text-base font-semibold text-accent">
                {doneLabel}
              </LinkButton.Label>
            </LinkButton>
          </View>
        </BottomSheet.Header>
        {children}
      </BottomSheet.Content>
    </BottomSheet>
  );
}
