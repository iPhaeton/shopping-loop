import { ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '../Backdrop';
import { Card } from '../Card';
import { Landscape } from '../Landscape';
import { useKeyboardReveal } from '../useKeyboardReveal';
import { NAME_TOP } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * What Sign in and Set name share: the app's name over the rising sun, the land running down the
 * screen behind, and the form on a frosted card. Both are what a new user sees first.
 *
 * The land is fixed; the name and card scroll. With the keyboard up, the whole card rides up over
 * the sun to sit just above it — the field and the button that sends it both in view
 * (`useKeyboardReveal`) — while the land stays where it is. `keyboardShouldPersistTaps` lets the first
 * tap on a button with the keyboard up press it, rather than only close the keyboard.
 */
export function AuthFrame({ children }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const reveal = useKeyboardReveal();

  return (
    <Backdrop art={<Landscape />}>
      <ScrollView
        ref={reveal.ref}
        onLayout={reveal.onLayout}
        onScroll={reveal.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + NAME_TOP }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <Text accessibilityRole="header" style={styles.name}>
          ShoppingLoop
        </Text>
        <Card
          style={styles.card}
          onLayout={({ nativeEvent: { layout } }) => reveal.setTarget(layout.y + layout.height)}>
          {children}
        </Card>
      </ScrollView>
    </Backdrop>
  );
}
