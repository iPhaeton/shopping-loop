import { StatusBar } from 'expo-status-bar';

import { useTheme } from '../../state/ThemeContext/useTheme';

/** Dark icons on the day sky, light ones on the night sky. */
export function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}
