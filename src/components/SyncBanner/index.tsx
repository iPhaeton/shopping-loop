import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { CloudIcon, CloudPuff } from '../icons';
import { SHOW_AFTER_MS } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * "Not saved *yet*" — which is what almost every failure means now that writes are queued and
 * retried. Deliberately muted rather than red: a lift, a tunnel or a dead spot is not an error, and
 * a screen that cries wolf every time signal drops teaches people to ignore it.
 *
 * `ErrorBanner` is for the other kind: a write the database refused, which is gone.
 */
export function SyncBanner({ pending }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const waiting = pending > 0;

  useEffect(() => {
    if (!waiting) {
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  if (!visible) return null;

  return (
    <View accessibilityLiveRegion="polite" style={styles.wrap}>
      <View
        style={styles.puff}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <CloudPuff color={colors.bannerSurface} />
      </View>
      <View style={styles.banner}>
        <CloudIcon color={colors.text} size={18} />
        <Text style={styles.text}>
          {t({
            comment: 'A quiet banner while changes made offline wait to be sent. # is how many changes.',
            message: plural(pending, {
              one: "# change will sync when you're back online",
              other: "# changes will sync when you're back online",
            }),
          })}
        </Text>
      </View>
    </View>
  );
}
