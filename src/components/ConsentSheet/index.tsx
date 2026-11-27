import { useLingui } from '@lingui/react/macro';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '../Card';
import { ErrorBanner } from '../ErrorBanner';
import { PillButton } from '../PillButton';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * What turning the AI assistant on means, asked before the first message (task 36, D9; App Store
 * guideline 5.1.2(i)): over the Chat screen while the assistant is off, and over Account when its
 * switch is turned on. The screen behind is veiled in the sky and hidden from VoiceOver.
 *
 * **Every claim is one of step 2's, worded exactly as signed off**, and the public privacy page
 * (step 8) matches it. Change one only together with that page.
 *
 * The caller decides what `Turn on`, `Not now` and the Privacy Policy link do — the link opens the
 * site's page as Account's does, which a presentational component, importing nothing from `lib/`,
 * leaves to its screen — and shows `error` when saving the choice failed: the sheet stays up, so
 * nothing is turned on that the account does not say is on.
 */
export function ConsentSheet({ pending, error, onTurnOn, onNotNow, onPrivacyPolicy }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const insets = useSafeAreaInsets();

  const privacy = t({
    comment:
      "Link at the foot of the Account screen: opens ShoppingLoop's Privacy Policy on its website. Use this document's usual name in this language. The links wrap onto another line when they don't fit.",
    message: 'Privacy Policy',
  });
  const lines = [
    t({
      comment: 'The AI assistant consent sheet, first line: what the assistant is. It must say plainly it is an AI and can be wrong.',
      message: 'The assistant is an AI. It can make mistakes, so check what it does.',
    }),
    t({
      comment:
        'The AI assistant consent sheet: what leaves the phone and where it goes. Anthropic is a company name: never translate it. Keep every item the sentence lists; the privacy policy says the same.',
      message:
        "It always sends your messages to Anthropic, a US company. It also sends list names, item titles and notes, and people's names and email addresses, including what other members typed, but only when it must read them to answer you.",
    }),
    t({
      comment: 'The AI assistant consent sheet: each account may use the assistant only so much per day.',
      message: "There's a daily limit on how much you can use it.",
    }),
    t({
      comment: 'The AI assistant consent sheet, last line. "Account" is the name of the Account screen.',
      message: 'You can turn it off any time in Account.',
    }),
  ];

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.veil} pointerEvents="none" />
      <Card style={[styles.card, { bottom: insets.bottom + 8 }]}>
        <Text accessibilityRole="header" style={styles.title}>
          {t({
            comment: 'Title of the sheet that asks before the AI assistant is turned on. Two lines at most.',
            message: 'Turn on the AI assistant?',
          })}
        </Text>
        <View style={styles.lines}>
          {lines.map((line) => (
            <Text key={line} style={styles.line}>
              {line}
            </Text>
          ))}
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={privacy}
          hitSlop={12}
          onPress={onPrivacyPolicy}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
          <Text style={styles.link}>{privacy}</Text>
        </Pressable>
        {error ? <ErrorBanner message={error} style={styles.error} /> : null}
        <PillButton
          label={t({
            comment: 'Button on the AI assistant consent sheet: agrees and turns the assistant on. Fits about 26 characters (22 in Cyrillic): full width.',
            message: 'Turn on',
          })}
          variant="filled"
          size="lg"
          disabled={pending}
          onPress={onTurnOn}
          style={styles.turnOn}
        />
        <PillButton
          label={t({
            comment: 'Button on the AI assistant consent sheet: leaves the assistant off. Fits about 26 characters (22 in Cyrillic): full width.',
            message: 'Not now',
          })}
          size="lg"
          disabled={pending}
          onPress={onNotNow}
          style={styles.notNow}
        />
      </Card>
    </View>
  );
}
