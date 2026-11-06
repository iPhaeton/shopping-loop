import { useLingui } from '@lingui/react/macro';
import { Linking, Pressable, Text } from 'react-native';

import { siteUrl } from '../../../lib/siteLinks';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

export function SiteLink({ page, label }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { i18n } = useLingui();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={12}
      onPress={() => void Linking.openURL(siteUrl(page, i18n.locale)).catch(() => {})}
      style={({ pressed }) => pressed && parentStyles.pressed}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}
