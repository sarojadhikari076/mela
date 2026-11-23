import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

type KeyboardFrameProps = { children: ReactNode; className?: string };

/**
 * Keeps a page's foot on the keyboard: the door's search bar in Mela Business, checkout's Pay in
 * Mela. React Native's avoiding view measures itself against its parent, which sits under the
 * navigation bar, so it's told where that parent starts on the screen; otherwise it would fall
 * short by the bar's height. Padding on Android too: the apps draw edge to edge, so Android no
 * longer shrinks the window for the keyboard (decisions 989 and 1053).
 */
export function KeyboardFrame({ children, className = 'flex-1' }: KeyboardFrameProps) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const [top, setTop] = useState(0);

  return (
    <View
      className={className}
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
