import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Whether the software keyboard is up. iOS says so as it starts to move (`keyboardWill*`), so what
 * depends on it changes with the keyboard rather than after it; Android only says so once it has
 * moved. The web has no such events and always reads `false`.
 *
 * For the chat (task 36): the floating chat button hides while typing, and the Chat screen's header
 * collapses to one row.
 */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return shown;
}
