import { useLingui } from '@lingui/react/macro';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { ArrowUpIcon, MicIcon, StopIcon, WaveIcon } from '../../../components/icons';
import { PillButton } from '../../../components/PillButton';
import { useTheme } from '../../../state/ThemeContext/useTheme';
import { COMPOSER_PAD } from '../constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * Chat's composer: the text box, the Microphone (task 46) and Send, in one pill, with a voice note
 * above it. While listening the box can't be edited and Send stays enabled, empty or not: it stops
 * listening and sends. While a turn runs Send is Stop and the Microphone is faded.
 */
export function Composer({
  draft,
  inputRef,
  webHeight,
  hint,
  busy,
  canSend,
  mic,
  listening,
  note,
  settings,
  onChangeText,
  onMic,
  onSend,
  onStop,
  onSettings,
}: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors, scheme } = useTheme();

  return (
    <>
      {note ? (
        <View style={styles.note}>
          <Text style={[styles.noteText, { color: hint }]}>{note}</Text>
          {settings ? (
            <PillButton
              label={t({
                comment:
                  "Button beside the note: opens the app's page in the phone's Settings app. Use the name the Settings app has in this language. Fits about 14 characters (12 in Cyrillic).",
                message: 'Settings',
              })}
              variant="filled"
              size="sm"
              onPress={onSettings}
            />
          ) : null}
        </View>
      ) : null}
      <View style={styles.composer}>
        <TextInput
          ref={inputRef}
          style={[styles.input, Platform.OS === 'web' && { height: webHeight + 2 * COMPOSER_PAD }]}
          value={draft}
          onChangeText={onChangeText}
          editable={!listening}
          multiline
          placeholder={
            listening
              ? t({
                  comment: "Placeholder of the AI assistant's message box while the phone listens to the user speak. Fits about 24 characters on one line.",
                  message: 'Listening…',
                })
              : t({
                  comment: 'Placeholder of the box the message to the AI assistant is typed in. Fits about 24 characters on one line.',
                  message: 'Ask about your lists',
                })
          }
          accessibilityLabel={t({
            comment: 'VoiceOver only: the box the message to the AI assistant is typed in.',
            message: 'Message the assistant',
          })}
          placeholderTextColor={colors.textMuted}
          keyboardAppearance={scheme}
          selectionColor={colors.primary}
        />
        {mic ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              listening
                ? t({
                    comment: 'VoiceOver only: the same button while it listens. Tapping it stops listening; the words stay in the message box.',
                    message: 'Stop listening',
                  })
                : t({
                    comment:
                      'VoiceOver only: the round microphone button beside Send in the AI assistant chat. Tapping it starts listening, and what the user says is written into the message box.',
                    message: 'Speak a message',
                  })
            }
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={onMic}
            style={({ pressed }) => [
              styles.mic,
              listening && styles.micListening,
              busy && styles.micDisabled,
              pressed && !busy && styles.pressed,
            ]}>
            {listening ? <WaveIcon color={colors.onPrimary} size={20} /> : <MicIcon color={colors.text} size={20} />}
          </Pressable>
        ) : null}
        {busy ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t({ comment: 'VoiceOver only: the round button that stops the AI assistant while it answers.', message: 'Stop' })}
            onPress={onStop}
            style={({ pressed }) => [styles.send, pressed && styles.pressed]}>
            <StopIcon color={colors.onPrimary} size={20} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t({ comment: 'VoiceOver only: the round button that sends the message to the AI assistant.', message: 'Send' })}
            accessibilityState={{ disabled: !canSend }}
            disabled={!canSend}
            onPress={onSend}
            style={({ pressed }) => [styles.send, !canSend && styles.sendDisabled, pressed && canSend && styles.pressed]}>
            <ArrowUpIcon color={colors.onPrimary} size={20} />
          </Pressable>
        )}
      </View>
    </>
  );
}
