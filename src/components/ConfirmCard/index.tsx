import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Card } from '../Card';
import { CardOutcome } from '../CardOutcome';
import { PillButton } from '../PillButton';
import { DANGER } from './constants';
import { RowsBox } from './RowsBox';
import { useStyles } from './styles';
import type { Props } from './types';
import { boxOf, copyOf, onlyList, roleName } from './utils';

/**
 * A call the AI assistant made that waits for the user's tap (task 36 step 6), drawn to step 6's
 * `chat-screen-confirm*` images: inline in the conversation where the model made the call, scrolling
 * with it (the owner's pick over pinning it above the composer).
 *
 * - **What it does**, then its targets as labelled rows. The names are the database's, as the server
 *   read them (`seen`), never the model's. Each is **one line, cut with `…`**: names have no length
 *   cap, and a card that grew with one could push its buttons off the screen.
 * - **Cancel and the confirm**, half a row each, as Sharing's confirm: `danger` where the UI confirms
 *   first (remove, leave, withdraw, block), `filled` for invite and role change, which the UI asks
 *   nothing before.
 * - **Once tapped**, both buttons are disabled, the confirm saying what it is doing, until the server
 *   answers every card of the message; then the outcome line takes their place — done, cancelled, or
 *   not done with the database's reason — whatever the model says next.
 * - **A label too long for its half shrinks** to fit, as far as `PillButton`'s floor, before it is cut
 *   (step 9): the translations of `Unblock`, `Renaming…`, `Unblocking…` and their kind outgrew it.
 *
 * **Step 7c** draws step 7b's eight kinds, which wait only when a mark says the quarantined model may
 * have steered them, to step 7c's images. All eight confirm `filled`: the UI asks nothing before any of
 * them (it bins without a confirm, since a bin restores). A card shows every row and every text it
 * will write (`RowsBox`), and a text it writes wraps in full, never cut: it is the user's check on what
 * the model wants to write. Items name their list: one list is the `List` row, several head their
 * items in the box. The kinds added since (`set_note`, and task 56 step 2's five) are drawn the same way.
 */
export function ConfirmCard({ card, decision, outcome, busy, onDecide }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const shownList = card.list ?? onlyList(card);
  const box = boxOf(card);
  const copy = copyOf(card, shownList);
  // The text a list rename or a list create writes, shown in its own row.
  const name = card.texts?.[0] ?? '';

  const cancel = t({
    comment: 'Button (verb) on an AI assistant confirmation card: the action does not happen. Fits about 12 characters (11 in Cyrillic), half of a row.',
    message: 'Cancel',
  });

  // Label, value, and whether the value wraps: a name the database gave is one line, cut with `…`; a
  // text the call will write (step 7c) wraps in full, and comes last, so the columns stay lined up.
  const rows: [string, string, boolean][] = [];
  if (card.person) {
    rows.push([t({ comment: 'A row label on an AI assistant confirmation card, before the name of the person the action is about.', message: 'Person' }), card.person.name, false]);
  }
  if (shownList) {
    rows.push([t({ comment: 'A row label on an AI assistant confirmation card, before the name of the list the action is about.', message: 'List' }), shownList.name, false]);
  }
  if (card.role) {
    rows.push([
      card.kind === 'set_role'
        ? t({ comment: "A row label on an AI assistant confirmation card, before the role a member's role changes to.", message: 'New role' })
        : t({ comment: 'A row label on an AI assistant confirmation card, before the role a person is invited with.', message: 'Role' }),
      roleName(card.role),
      false,
    ]);
  }
  if (card.kind === 'rename_list') {
    rows.push([t({ comment: 'A row label on an AI assistant confirmation card, before the new name a list would take.', message: 'New name' }), name, true]);
  }
  if (card.kind === 'create_list') {
    rows.push([t({ context: 'list', comment: "A row label on an AI assistant confirmation card, before the name of the list it would create: a list's name, not a person's.", message: 'Name' }), name, true]);
  }

  const answered = decision !== undefined;
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{copy.title}</Text>
      <View style={styles.table}>
        <View style={styles.labels}>
          {rows.map(([label]) => (
            <Text key={label} style={styles.label}>
              {label}
            </Text>
          ))}
        </View>
        <View style={styles.values}>
          {rows.map(([label, value, wraps]) => (
            <Text key={label} numberOfLines={wraps ? undefined : 1} style={styles.value}>
              {value}
            </Text>
          ))}
        </View>
      </View>
      {box ? <RowsBox groups={box} /> : null}
      {copy.note ? <Text style={[styles.second, styles.note]}>{copy.note}</Text> : null}
      {outcome ? (
        <View style={styles.ending}>
          <CardOutcome outcome={outcome} />
        </View>
      ) : (
        <View style={styles.actions}>
          <PillButton
            label={copy.noLabel}
            visibleLabel={cancel}
            size="md"
            disabled={answered || busy}
            onPress={() => onDecide('cancel')}
            style={styles.half}
            fit
          />
          <PillButton
            label={copy.yesLabel}
            visibleLabel={decision === 'confirm' ? copy.doing : copy.yes}
            variant={DANGER.includes(card.kind) ? 'danger' : 'filled'}
            size="md"
            disabled={answered || busy}
            onPress={() => onDecide('confirm')}
            style={styles.half}
            fit
          />
        </View>
      )}
    </Card>
  );
}
