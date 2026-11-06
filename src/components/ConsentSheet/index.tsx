import { useLingui } from '@lingui/react/macro';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { themedStyles } from '../../state/ThemeContext';
import { fonts } from '../../theme';
import { Card } from '../Card';
import { ErrorBanner } from '../ErrorBanner';
import { PillButton } from '../PillButton';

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
export function ConsentSheet({
  pending,
  error,
  onTurnOn,
  onNotNow,
  onPrivacyPolicy,
}: {
  pending: boolean;
  error: string | null;
  onTurnOn: () => void;
  onNotNow: () => void;
  onPrivacyPolicy: () => void;
}) {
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
        'To answer you, it sends your messages to Anthropic, in the USA, with what it reads to answer them: list and item names, and the names of people on your shared lists and in invitations, including what other members typed.',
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

// Measured off `chat-consent` (task 36 step 2): the card x 20–370, 8 above the safe area, padded 24 as
// Sign in's; the title serif 30/38; the lines 15.5/22, 10 apart; the link in Account's style.
const useStyles = themedStyles((colors) => ({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  veil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.skyTop,
    opacity: 0.72,
  },
  card: {
    position: 'absolute',
    left: 20,
    right: 20,
    padding: 24,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 30,
    lineHeight: 38,
    color: colors.text,
  },
  lines: {
    marginTop: 12,
    gap: 10,
  },
  line: {
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.text,
  },
  linkRow: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  link: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.6,
  },
  error: {
    marginHorizontal: 0,
    marginTop: 16,
  },
  turnOn: {
    marginTop: 20,
  },
  notNow: {
    marginTop: 12,
  },
}));
