import { createNavigationContainerRef } from '@react-navigation/native';

import type { RootStackParamList } from './types';

/**
 * The navigator, for the one caller outside a screen: `ChatProvider` (task 36), which sits above
 * `RootNavigator`'s `NavigationContainer` so the conversation outlives Chat being popped. It reads
 * which screen is under Chat for the chat's context, and opens the screen an `open_screen` action
 * names. Screens still take `navigation` as a prop, never this (`screens-take-navigation-props`).
 */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
