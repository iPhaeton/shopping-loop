import { I18nProvider } from '@lingui/react';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AccountLocale } from './src/components/AccountLocale';
import { ListsForSignedInUser } from './src/components/ListsForSignedInUser';
import { StagingMarker } from './src/components/StagingMarker';
import { ThemedStatusBar } from './src/components/ThemedStatusBar';
import { i18n } from './src/i18n';
import { onStaging } from './src/lib/supabaseTarget';
import { RootNavigator } from './src/navigation/RootNavigator';
import { SessionProvider } from './src/state/SessionContext';
import { SortProvider } from './src/state/SortContext';
import { ThemeProvider } from './src/state/ThemeContext';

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
