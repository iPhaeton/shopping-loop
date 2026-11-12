import { useLingui } from '@lingui/react';
import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';

import { ScreenSky } from '../../components/ScreenSky';
import { useSession } from '../../state/SessionContext/useSession';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { navigationRef } from '../navigationRef';
import { hideSplash } from '../splash';
import { EMBLEM, EMBLEM_WAIT_MS } from './constants';
import { useStyles } from './styles';
import { screensFor, Stack } from './utils';

export function RootNavigator() {
  const { state } = useSession();
  const { name, colors } = useTheme();
  const styles = useStyles();
  // `screensFor`'s titles are read in render; reading the context re-renders them on a change of
  // language.
  useLingui();

  // What the navigator paints where no screen does — behind a push, say. Left at React Navigation's
  // default, that is a white card sliding across the night sky.
  const navigationTheme = useMemo<Theme>(() => {
    const base = name === 'night' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.skyTop,
        card: colors.skyTop,
        text: colors.text,
        border: colors.divider,
      },
    };
  }, [name, colors]);

  const loading = state.status === 'loading';
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(hideSplash, EMBLEM_WAIT_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  // Nothing is known yet about whether a stored session exists; showing either stack here would
  // flash the wrong one. What shows instead carries on from the native launch screen, which hides
  // over it once the emblem is drawn: the same emblem in the same place, now on the in-app theme's
  // sky, with a spinner below.
  if (state.status === 'loading') {
    return (
      <View style={styles.loading}>
        <View
          style={styles.sky}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <ScreenSky />
        </View>
        <Image
          source={EMBLEM[name]}
          style={styles.emblem}
          accessibilityIgnoresInvertColors
          onLoad={hideSplash}
          onError={hideSplash}
        />
        <ActivityIndicator color={colors.primary} style={styles.spinner} />
      </View>
    );
  }

  // Every screen draws its own header, so none of the native header's styling lives here.
  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme} onReady={hideSplash}>
      <Stack.Navigator screenOptions={{ contentStyle: { backgroundColor: colors.skyTop } }}>
        {screensFor(state)}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

