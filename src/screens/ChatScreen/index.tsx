import { useLingui } from '@lingui/react/macro';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { assistantName } from '../../components/assistantName';
import { Card } from '../../components/Card';
import { ConfirmCard } from '../../components/ConfirmCard';
import { ConsentSheet } from '../../components/ConsentSheet';
import { ErrorBanner } from '../../components/ErrorBanner';
import { HillEdge, Hillside } from '../../components/Hillside';
import { ArrowUpIcon, ChevronIcon, StopIcon } from '../../components/icons';
import { IconButton } from '../../components/IconButton';
import { PillButton } from '../../components/PillButton';
import { HEADER_GAP } from '../../components/ScreenHeader/constants';
import { SkyFill } from '../../components/Sky';
import { useKeyboardShown } from '../../components/useKeyboardShown';
import { serverMessage } from '../../lib/serverMessages';
import { siteUrl } from '../../lib/siteLinks';
import type { ChatScreenProps } from '../../navigation/types';
import { bandAt, contrastRatio } from '../../state/bands';
import { useChat } from '../../state/ChatContext';
import { workingText } from '../../state/chatNotes';
import { useTheme } from '../../state/ThemeContext';
import { COMPOSER_LINE, COMPOSER_MAX_LINES, COMPOSER_PAD } from './constants';
import { useStyles } from './styles';
import type { EntryProps, IntroProps } from './types';

/**
 * The AI assistant (task 36), drawn to step 2's images: Sharing's pinned header — Back, `New chat`
 * opposite it, the title, the hill — over the conversation on band 0's land, and the composer at the
 * bottom. Everything it shows comes from `ChatProvider`, which outlives this screen: leaving Chat
 * and coming back finds the conversation where it was, scrolled to its end, and the unsent text still
 * in the composer.
 *
 * - **While the keyboard is up the header collapses** to its row, a small `AI assistant` between
 *   Back and New chat, over the hill's edge: the full header left the SE 33 pt of conversation.
 * - **Reply text is plain `Text`:** no Markdown, and nothing in it is a link.
 * - **Before the first message, the consent sheet** (D9) covers the screen while the assistant is
 *   off, or when the server said so. `Not now` goes back, since there is nothing to do here without it.
 * - **Confirmation cards** (step 6) sit in the conversation where the model made their calls
 *   (`ConfirmCard`). While they wait, the composer stays open: sending a message cancels them.
 *
 * Takes `navigation` and `route` as props, as every screen does: `route.params.listId` is the list it
 * was opened from, which the message's context names.
 */
export function ChatScreen({ navigation, route }: ChatScreenProps) {
  const styles = useStyles();
  const { i18n, t } = useLingui();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const typing = useKeyboardShown();
  const { entries, phase, working, draft, setDraft, consented, consentAsked, send, decide, stop, newChat, turnOn } = useChat();
  const scroll = useRef<ScrollView>(null);
  const [consentPending, setConsentPending] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [webHeight, setWebHeight] = useState(COMPOSER_LINE);
  const input = useRef<TextInput>(null);

  const listId = route.params?.listId;
  // A turn runs. Cards waiting (`awaiting`) leave the composer and New chat free: a message sent
  // then cancels them (the owner's pick, task 36 step 6).
  const busy = phase === 'sending' || phase === 'streaming';
  const canSend = draft.trim().length > 0;
  const sheet = !consented || consentAsked;
  const title = assistantName();

  // The land the conversation lies on, and its quiet ink: `textSecondary` where it passes AA on band
  // 0, the band's own ink where it does not — Sharing's rule for its hints.
  const ground = bandAt(colors, 0);
  const hint = contrastRatio(colors.textSecondary, ground.color) >= 4.5 ? colors.textSecondary : ground.ink;

  const newChatLabel = t({
    comment:
      'Button in the AI assistant chat: starts a new, empty conversation. Fits about 12 characters (10 in Cyrillic): beside Back and the small title while typing.',
    message: 'New chat',
  });

  async function pressTurnOn() {
    setConsentPending(true);
    setConsentError(null);
    const { error } = await turnOn();
    setConsentPending(false);
    setConsentError(error);
  }

  const toEnd = (animated: boolean) => scroll.current?.scrollToEnd({ animated });

  // The web's text area keeps whatever height it is given, and reports a content height that never
  // drops below it, so it is measured here instead: at no height at all, its scroll height is its
  // text. Native text inputs grow and shrink by themselves, up to `maxHeight`.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = input.current as unknown as HTMLTextAreaElement | null;
    if (!node || typeof node.scrollHeight !== 'number') return;
    const height = node.style.height;
    node.style.height = '0px';
    const text = node.scrollHeight - 2 * COMPOSER_PAD;
    node.style.height = height;
    setWebHeight(Math.min(Math.max(text, COMPOSER_LINE), COMPOSER_LINE * COMPOSER_MAX_LINES));
  }, [draft]);

  // Hidden from VoiceOver and TalkBack while the sheet covers it.
  const behindSheet = sheet
    ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const }
    : {};

  return (
    <View style={[styles.screen, { backgroundColor: ground.color }]}>
      <View style={styles.header} {...behindSheet}>
        <View style={{ paddingTop: insets.top + HEADER_GAP }}>
          <View
            style={styles.fill}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <SkyFill />
          </View>
          <View style={styles.row}>
            <IconButton
              label={t({ comment: 'VoiceOver only: the round arrow button that goes back to the previous screen.', message: 'Back' })}
              outline={colors.outline}
              onPress={() => navigation.goBack()}>
              <ChevronIcon direction="left" color={colors.text} size={18} />
            </IconButton>
            {typing ? (
              <Text accessibilityRole="header" numberOfLines={1} style={styles.rowTitle}>
                {title}
              </Text>
            ) : null}
            <PillButton label={newChatLabel} disabled={busy} onPress={newChat} />
          </View>
          {typing ? (
            <View style={styles.collapsedGap} />
          ) : (
            <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
              {title}
            </Text>
          )}
        </View>
        {typing ? <HillEdge ground={ground.color} /> : <Hillside ground={ground.color} />}
      </View>

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        {...behindSheet}>
        <ScrollView
          ref={scroll}
          style={styles.body}
          contentContainerStyle={styles.conversation}
          keyboardShouldPersistTaps="handled"
          onLayout={() => toEnd(false)}
          onContentSizeChange={() => toEnd(true)}>
          {entries.length === 0 ? <Intro onPick={setDraft} /> : null}
          {entries.map((entry) => (
            <Entry
              key={entry.id}
              entry={entry}
              hint={hint}
              busy={busy}
              newChatLabel={newChatLabel}
              onNewChat={newChat}
              onDecide={decide}
            />
          ))}
          {working ? (
            <View style={styles.working}>
              <ActivityIndicator size="small" color={hint} />
              <Text style={[styles.quiet, { color: hint }]}>{workingText(working)}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.composerSlot, { paddingBottom: (typing ? 0 : insets.bottom) + 8 }]}>
          <View style={styles.composer}>
            <TextInput
              ref={input}
              style={[styles.input, Platform.OS === 'web' && { height: webHeight + 2 * COMPOSER_PAD }]}
              value={draft}
              onChangeText={setDraft}
              multiline
              placeholder={t({
                comment: 'Placeholder of the box the message to the AI assistant is typed in. Fits about 30 characters on one line.',
                message: 'Ask about your lists',
              })}
              accessibilityLabel={t({
                comment: 'VoiceOver only: the box the message to the AI assistant is typed in.',
                message: 'Message the assistant',
              })}
              placeholderTextColor={colors.textMuted}
              keyboardAppearance={scheme}
              selectionColor={colors.primary}
            />
            {busy ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t({ comment: 'VoiceOver only: the round button that stops the AI assistant while it answers.', message: 'Stop' })}
                onPress={stop}
                style={({ pressed }) => [styles.send, pressed && styles.pressed]}>
                <StopIcon color={colors.onPrimary} size={20} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t({ comment: 'VoiceOver only: the round button that sends the message to the AI assistant.', message: 'Send' })}
                accessibilityState={{ disabled: !canSend }}
                disabled={!canSend}
                onPress={() => void send(draft, listId)}
                style={({ pressed }) => [styles.send, !canSend && styles.sendDisabled, pressed && canSend && styles.pressed]}>
                <ArrowUpIcon color={colors.onPrimary} size={20} />
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {sheet ? (
        <ConsentSheet
          pending={consentPending}
          error={consentError}
          onTurnOn={() => void pressTurnOn()}
          onNotNow={() => navigation.goBack()}
          onPrivacyPolicy={() => void Linking.openURL(siteUrl('privacy', i18n.locale)).catch(() => {})}
        />
      ) : null}
    </View>
  );
}

/** A new chat's card: what the assistant is, and requests to start from. A tap fills the composer. */
function Intro({ onPick }: IntroProps) {
  const styles = useStyles();
  const { t } = useLingui();
  // The comment is written out in each: Lingui reads it as a literal.
  const examples = [
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: 'Add milk and eggs to my list',
    }),
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: "What's still left to buy?",
    }),
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: 'Share a list with a friend',
    }),
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: 'Switch to the night theme',
    }),
  ];

  return (
    <Card style={styles.intro}>
      <Text style={styles.replyText}>
        {t({
          comment:
            'The first card of a new AI assistant chat: what it is and what it can do. It says it is an AI and can be wrong; never give it a name or a gender.',
          message:
            "I'm an AI assistant for your lists. I can add, tick off and remove items, make and share lists, and change settings, all from a message. I can get things wrong, so check what I've done.",
        })}
      </Text>
      <Text style={styles.tryAsking}>
        {t({ comment: 'A small heading on a new AI assistant chat, above example requests to tap.', message: 'Try asking' })}
      </Text>
      <View style={styles.examples}>
        {examples.map((example) => (
          <PillButton key={example} label={example} onPress={() => onPick(example)} />
        ))}
      </View>
    </Card>
  );
}

function Entry({ entry, hint, busy, newChatLabel, onNewChat, onDecide }: EntryProps) {
  const styles = useStyles();

  const body = (() => {
    switch (entry.kind) {
      case 'user':
        return (
          <View style={styles.userRow}>
            <View style={styles.bubble}>
              <Text style={styles.userText}>{entry.text}</Text>
            </View>
          </View>
        );
      case 'assistant':
        return (
          <Card style={styles.reply}>
            <Text style={styles.replyText}>{entry.text}</Text>
          </Card>
        );
      case 'aside':
        return <Text style={[styles.quiet, styles.aside, { color: hint }]}>{entry.text}</Text>;
      case 'note':
        return <Text style={[styles.quiet, styles.note, { color: hint }]}>{entry.text}</Text>;
      case 'error':
        return <ErrorBanner message={entry.text} style={styles.error} />;
      case 'notice':
        return (
          <Card style={styles.notice}>
            <Text style={styles.noticeText}>{entry.text}</Text>
            {entry.newChat ? (
              <PillButton
                label={newChatLabel}
                variant="filled"
                size="md"
                disabled={busy}
                onPress={onNewChat}
                style={styles.noticeAction}
              />
            ) : null}
          </Card>
        );
      case 'card': {
        const { card, outcome } = entry;
        if (!card) return null;
        return (
          <ConfirmCard
            card={card}
            decision={entry.decision}
            // The database's own words where they came, translated where this app knows them.
            outcome={
              outcome && {
                status: outcome.status,
                reason: outcome.message ? serverMessage({ code: outcome.code, message: outcome.message }) : null,
              }
            }
            busy={busy}
            onDecide={(decision) => onDecide(card.id, decision)}
          />
        );
      }
    }
  })();

  return entry.dim ? <View style={styles.dim}>{body}</View> : body;
}
