import { I18nProvider } from '@lingui/react';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Props } from './src/components/ListsForSignedInUser/types';
import { StagingMarker } from './src/components/StagingMarker';
import { i18n } from './src/i18n';
import { onStaging } from './src/lib/supabaseTarget';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ChatProvider } from './src/state/ChatContext';
import { ListsProvider } from './src/state/ListsContext';
import { NotificationsProvider } from './src/state/NotificationsContext';
import { SessionProvider, useSession } from './src/state/SessionContext';
import { SortProvider } from './src/state/SortContext';
import { ThemeProvider, useTheme } from './src/state/ThemeContext';
import { useAccountLocale } from './src/state/useAccountLocale';

/**
 * The native launch screen stays up until the app's first screen is fully drawn — `hideSplash`
 * (`src/navigation/splash.ts`), called from `RootNavigator`, which renders only once `ThemeProvider`'s
 * gate has read the preference and the fonts, so what it uncovers is already in the right theme. The
 * launch screen itself follows the device's appearance until JS sets the app's own; what this rules
 * out is anything in between, like the root view in last session's colour. `SortProvider` gates the
 * same way, on the remembered sorts, so no list is ever drawn in an order it then leaves.
 * `StagingMarker` comes after the navigator, inside both gates: it appears with the first screen and
 * draws over every one. The `onStaging()` check is made here, so the component stays presentational
 * and imports nothing from `lib/`.
 *
 * `I18nProvider` is outermost because everything below it shows text — the theme's own Auto hint
 * included. Its catalog is already active by the time this renders (`src/i18n`), so the first frame
 * is in the device's language; switching later re-renders whatever reads it through `useLingui` or
 * `<Trans>`. No `defaultComponent`: `<Trans>` sits inside a `<Text>` and returns a bare string.
 */
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 250 });

export default function App() {
  return (
    <I18nProvider i18n={i18n}>
      <SafeAreaProvider>
        <ThemeProvider>
          <SortProvider>
            <SessionProvider>
              <AccountLocale />
              <ListsForSignedInUser>
                <ThemedStatusBar />
                <RootNavigator />
              </ListsForSignedInUser>
            </SessionProvider>
            {onStaging() && <StagingMarker />}
          </SortProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </I18nProvider>
  );
}

/** Saves the app's language on the signed-in account, for the sign-in code email. Draws nothing. */
function AccountLocale() {
  useAccountLocale();
  return null;
}

/** Dark icons on the day sky, light ones on the night sky. */
function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

/**
 * The list provider exists only while somebody is signed in. That is what lets it fetch on mount
 * without consulting the session, and what discards one account's lists on sign-out: the provider
 * unmounts and its state goes with it. `key` covers the case of a different account signing in
 * without the first provider ever unmounting.
 *
 * The same id also goes in as a prop, because the outbox and the cached rows are stored per user
 * and two accounts share one device's disk.
 *
 * The unread count lives inside it for the same reason, and hears the database through its channel.
 * So does the AI assistant's conversation (task 36): it reads both, and a sign-out ends it (D7).
 */
function ListsForSignedInUser({ children }: Props) {
  const { state, signOut } = useSession();

  if (state.status !== 'signedIn') return <>{children}</>;

  const userId = state.session.user.id;
  return (
    <ListsProvider key={userId} userId={userId} onSessionRevoked={() => void signOut('revoked')}>
      <NotificationsProvider>
        <ChatProvider>{children}</ChatProvider>
      </NotificationsProvider>
    </ListsProvider>
  );
}
