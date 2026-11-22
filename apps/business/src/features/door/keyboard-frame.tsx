import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

type KeyboardFrameProps = { children: ReactNode };

/**
 * Lifts the door's bar onto the keyboard. React Native's avoiding view measures itself against
 * its parent, which sits under the navigation bar here, so it's told where that parent starts on
 * the screen; otherwise it would fall short by the navigation bar's height, the search under the
 * keys. Padding on Android too: the app draws edge to edge (decision 989).
 */
export function KeyboardFrame({ children }: KeyboardFrameProps) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const [top, setTop] = useState(0);

  return (
    <View
      className="flex-1"
      onLayout={() => {
        frame.current?.measureInWindow((_x, y) => {
          setTop(y);
        });
      }}
      ref={frame}
    >
      <KeyboardAvoidingView behavior="padding" className="flex-1" keyboardVerticalOffset={top}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
