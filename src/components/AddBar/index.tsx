import { Trans, useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * Text field + submit button: adding a list or an item, renaming a list, sharing a list (through
 * `UserAutocomplete`), and — through `onCancel` — `ItemRow`'s in-place rename. Owns its own draft
 * text and clears it once a non-blank value has been handed to `onSubmit`, unless the caller holds
 * the text through `value`.
 *
 * `initialValue` seeds that draft on mount only — it is a starting point, not a controlled value, so
 * a bar that is open while the underlying name changes keeps what the user is typing.
 */
export function AddBar({
  placeholder,
  buttonLabel,
  initialValue = '',
  autoFocus = false,
  onSubmit,
  onCancel,
  accessibilityLabel = placeholder,
  value: controlledValue,
  onChangeText,
  canSubmit: submittable,
  autoCapitalize,
}: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors, scheme } = useTheme();
  const [draft, setDraft] = useState(initialValue);
  const controlled = controlledValue !== undefined;
  const value = controlled ? controlledValue : draft;
  const canSubmit = submittable ?? value.trim().length > 0;

  function change(text: string) {
    if (!controlled) setDraft(text);
    onChangeText?.(text);
  }

  function submit() {
    if (!canSubmit) return;
    onSubmit(value);
    if (!controlled) setDraft('');
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={change}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardAppearance={scheme}
        selectionColor={colors.primary}
        accessibilityLabel={accessibilityLabel}
        autoCapitalize={autoCapitalize}
        autoFocus={autoFocus}
        returnKeyType="done"
        onSubmitEditing={submit}
        autoCorrect={false}
      />
      {onCancel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t({
            comment: 'Button beside a text field being edited: closes the editor without saving.',
            message: 'Cancel',
          })}
          onPress={onCancel}
          hitSlop={4}
          style={({ pressed }) => [styles.cancel, pressed && styles.buttonPressed]}>
          <Text style={styles.cancelText}>
            <Trans comment="Button beside a text field being edited: closes the editor without saving.">
              Cancel
            </Trans>
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
        accessibilityState={{ disabled: !canSubmit }}
        disabled={!canSubmit}
        onPress={submit}
        style={({ pressed }) => [
          styles.button,
          !canSubmit && styles.buttonDisabled,
          pressed && canSubmit && styles.buttonPressed,
        ]}>
        <Text style={styles.buttonText}>{buttonLabel}</Text>
      </Pressable>
    </View>
  );
}
