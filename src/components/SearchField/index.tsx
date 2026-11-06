import { useLingui } from '@lingui/react/macro';
import { Pressable, TextInput, View } from 'react-native';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { CloseIcon, SearchIcon } from '../icons';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The search field, on `AddBar`'s surface — outline, shadow, the 20pt inset — in the Create / Add
 * bar's place while a screen is in search mode. The text is the screen's: it filters as it is typed,
 * with no submit and no debounce.
 *
 * The × (`Clear search`) shows only while there is something to clear. There is no `Cancel`:
 * search is the resting state, so there is no panel to close. When the × is absent its 44pt stays,
 * so typing the first letter moves nothing.
 */
export function SearchField({ placeholder, value, onChangeText }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors, scheme } = useTheme();

  return (
    <View style={styles.container}>
      <SearchIcon color={colors.textMuted} size={18} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardAppearance={scheme}
        selectionColor={colors.primary}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t({
            comment: 'VoiceOver only: the × button in the search field, which empties it.',
            message: 'Clear search',
          })}
          onPress={() => onChangeText('')}
          hitSlop={4}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
          <CloseIcon color={colors.textMuted} size={18} />
        </Pressable>
      ) : (
        <View style={styles.clear} />
      )}
    </View>
  );
}
