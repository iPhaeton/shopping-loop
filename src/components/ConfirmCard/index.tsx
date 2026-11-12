import { plural, t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Card } from '../Card';
import { CardOutcome } from '../CardOutcome';
import { PillButton } from '../PillButton';
import { DANGER } from './constants';
import { RowsBox } from './RowsBox';
import { useStyles } from './styles';
import type { BoxGroup, ConfirmCardData, Named, Props } from './types';

function roleName(role: NonNullable<ConfirmCardData['role']>): string {
  switch (role) {
    case 'reader':
      return t({ comment: 'A role, as a value on an AI assistant confirmation card: can only see the list.', message: 'Reader' });
    case 'writer':
      return t({ comment: 'A role, as a value on an AI assistant confirmation card: can add and change items.', message: 'Writer' });
    case 'owner':
      return t({ comment: 'A role, as a value on an AI assistant confirmation card: can also share, rename and delete the list.', message: 'Owner' });
  }
}

/**
 * The single list a card's items are all on, or `null` when they are on several (task 36 step 7c):
 * one list is the labelled `List` row, several head their own items inside the box.
 */
function onlyList(card: ConfirmCardData): Named | null {
  const lists = new Map((card.items ?? []).map((item) => [item.list.id, item.list]));
  return lists.size === 1 ? [...lists.values()][0] : null;
}

/**
 * A card's box (task 36 step 7c): a delete's items or an add's titles as bullets, a rename's pairs,
 * in call order; items from several lists in one group per list, in the order the call first names
 * each. `null` for a kind without rows.
 */
function boxOf(card: ConfirmCardData): BoxGroup[] | null {
  const items = card.items ?? [];
  const texts = card.texts ?? [];
  if (card.kind === 'add_items') {
    return [{ key: 'texts', heading: null, rows: texts.map((text, index) => ({ key: String(index), text, from: null })) }];
  }
  if (card.kind !== 'delete_items' && card.kind !== 'rename_item') return null;
  const groups = new Map<string, BoxGroup>();
  for (const [index, item] of items.entries()) {
    const group = groups.get(item.list.id) ?? { key: item.list.id, heading: item.list.name, rows: [] };
    group.rows.push(
      card.kind === 'rename_item'
        ? { key: String(index), text: texts[index] ?? '', from: item.name }
        : { key: String(index), text: item.name, from: null }
    );
    groups.set(item.list.id, group);
  }
  const all = [...groups.values()];
  return all.length === 1 ? [{ ...all[0], heading: null }] : all;
}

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
 *
 * **Step 7c** draws step 7b's eight kinds, which wait only when a mark says the quarantined model may
 * have steered them, to step 7c's images. All eight confirm `filled`: the UI asks nothing before any of
 * them (it bins without a confirm, since a bin restores). A card shows every row and every text it
 * will write (`RowsBox`), and a text it writes wraps in full, never cut: it is the user's check on what
 * the model wants to write. Items name their list: one list is the `List` row, several head their
 * items in the box.
 */
export function ConfirmCard({ card, decision, outcome, busy, onDecide }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const shownList = card.list ?? onlyList(card);
  const box = boxOf(card);
  // Plain identifiers, as Lingui's placeholders need.
  const person = card.person?.name ?? '';
  const list = shownList?.name ?? '';
  const name = card.texts?.[0] ?? '';
  const count = card.kind === 'add_items' ? (card.texts?.length ?? 0) : (card.items?.length ?? 0);

  const cancel = t({
    comment: 'Button (verb) on an AI assistant confirmation card: the action does not happen. Fits about 12 characters (11 in Cyrillic), half of a row.',
    message: 'Cancel',
  });

  // Shared by the two deletes and the two renames: the same button, the same words.
  const deleteYes = t({ comment: 'Button (verb) on an AI assistant confirmation card: deletes the items or the list, which can be restored from the deleted ones. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Delete' });
  const deleteDoing = t({ comment: 'The Delete button of an AI assistant confirmation card once tapped, while the deletion is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Deleting…' });
  const renameYes = t({ comment: 'Button (verb) on an AI assistant confirmation card: renames the items or the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Rename' });
  const renameDoing = t({ comment: 'The Rename button of an AI assistant confirmation card once tapped, while the new names are on their way. Fits about 12 characters (11 in Cyrillic).', message: 'Renaming…' });

  const copy = (() => {
    switch (card.kind) {
      case 'invite':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to invite a person to a list. Nothing happens until the user taps.', message: 'Invite to a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: sends the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Invite' }),
          doing: t({ comment: 'The Invite button of an AI assistant confirmation card once tapped, while the invitation is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Inviting…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms an invitation on an AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Invite ${person} to ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an invitation's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Don't invite ${person}` }),
        };
      case 'set_role':
        return {
          title: t({ comment: "Heading of an AI assistant confirmation card: the assistant asks to change a member's role on a list. Nothing happens until the user taps.", message: 'Change a role' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: changes the role. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Change role' }),
          doing: t({ comment: 'The Change role button of an AI assistant confirmation card once tapped, while the change is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Changing…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms a role change on an AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Change the role of ${person} on ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a role change's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Keep the role of ${person}` }),
        };
      case 'remove_member':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to remove a person from a list. Nothing happens until the user taps.', message: 'Remove from a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: removes the person from the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Remove' }),
          doing: t({ comment: 'The Remove button of an AI assistant confirmation card once tapped, while the removal is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Removing…' }),
          note: t({ comment: "On an AI assistant card that removes a person from a list: what it costs. \"they\" is that one person, whose gender is unknown: avoid gendered forms.", message: "This can't be undone: they'd need a new invitation to come back." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms removing a person on an AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Remove ${person} from ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a removal's AI assistant card. {person} is a person's name and {list} a list's name, as typed: never inflect either. The person's gender is unknown.", message: `Keep ${person} on ${list}` }),
        };
      case 'leave_list':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to take the user off a list. Nothing happens until the user taps.', message: 'Leave a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: the user leaves the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Leave' }),
          doing: t({ comment: 'The Leave button of an AI assistant confirmation card once tapped, while leaving is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Leaving…' }),
          note: t({ comment: 'On an AI assistant card that takes the user off a list: what it costs. Address the user; their gender is unknown.', message: "You'd need a new invitation to come back." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms leaving a list on an AI assistant card. {list} is a list's name as typed: never inflect it.", message: `Leave ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would take the user off a list. {list} is a list's name as typed: never inflect it.", message: `Stay on ${list}` }),
        };
      case 'withdraw_invitation':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to withdraw an invitation to a list that has not been answered. Nothing happens until the user taps.', message: 'Withdraw an invitation' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: withdraws the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Withdraw' }),
          doing: t({ comment: 'The Withdraw button of an AI assistant confirmation card once tapped, while the withdrawal is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Withdrawing…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms withdrawing an invitation on an AI assistant card. {person} is the invited person's name as they typed it: never inflect it; phrase it so the name needs no ending. Their gender is unknown.", message: `Withdraw the invitation for ${person}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a withdrawal's AI assistant card. {person} is the invited person's name as they typed it: never inflect it; phrase it so the name needs no ending. Their gender is unknown.", message: `Keep the invitation for ${person}` }),
        };
      case 'block':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to decline an invitation and block the person who sent it. Nothing happens until the user taps.', message: 'Block a person' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: declines the invitation and blocks its sender. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Block' }),
          doing: t({ comment: 'The Block button of an AI assistant confirmation card once tapped, while the block is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Blocking…' }),
          note: t({ comment: "On an AI assistant card that blocks a person: what it does. \"them\" is that one person, whose gender is unknown: avoid gendered forms; use a present tense, a passive or a label form. 'Blocked people' is the name of that screen: use its translation.", message: "The invitation is declined, and you won't see invitations from them. Unblock them any time under Blocked people." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms a block on an AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Block ${person}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of a block's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Don't block ${person}` }),
        };
      case 'delete_items':
        return {
          title: t({ comment: "Heading of an AI assistant confirmation card: the assistant asks to delete # items. Deleted items go to their list's deleted items and can be restored, as the app's own Delete does. Nothing happens until the user taps.", message: plural(count, { one: 'Delete an item', other: 'Delete # items' }) }),
          yes: deleteYes,
          doing: deleteDoing,
          note: t({ comment: "On an AI assistant card that deletes items: how to get them back. 'Show deleted' is the switch on a list: use its translation.", message: 'You can restore them: turn on Show deleted on their list.' }),
          yesLabel: t({ comment: 'VoiceOver only: the button that confirms deleting # items on an AI assistant card.', message: plural(count, { one: 'Delete the item', other: 'Delete the # items' }) }),
          noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would delete # items.', message: plural(count, { one: 'Keep the item', other: 'Keep the # items' }) }),
        };
      case 'delete_list':
        return {
          title: t({ comment: "Heading of an AI assistant confirmation card: the assistant asks to delete a list. A deleted list goes to the deleted lists and can be restored, as the app's own Delete does. Nothing happens until the user taps.", message: 'Delete a list' }),
          yes: deleteYes,
          doing: deleteDoing,
          note: t({ comment: "On an AI assistant card that deletes a list: how to get it back. 'Show deleted' is the switch, and 'Lists' the name of the screen: use their translations.", message: 'You can restore it: turn on Show deleted on Lists.' }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms deleting a list on an AI assistant card. {list} is a list's name as typed: never inflect it.", message: `Delete ${list}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would delete a list. {list} is a list's name as typed: never inflect it.", message: `Keep ${list}` }),
        };
      case 'accept':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to accept an invitation to a list. Nothing happens until the user taps.', message: 'Accept an invitation' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: accepts the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Accept' }),
          doing: t({ comment: 'The Accept button of an AI assistant confirmation card once tapped, while accepting is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Accepting…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms accepting an invitation on an AI assistant card. {list} is a list's name and {person} the name of the person who sent the invitation, as typed: never inflect either. The person's gender is unknown.", message: `Accept the invitation to ${list} from ${person}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would accept an invitation. {list} is a list's name as typed: never inflect it.", message: `Don't accept the invitation to ${list}` }),
        };
      case 'unblock':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to unblock a person the user blocked. Nothing happens until the user taps.', message: 'Unblock a person' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: unblocks the person. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Unblock' }),
          doing: t({ comment: 'The Unblock button of an AI assistant confirmation card once tapped, while the unblock is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Unblocking…' }),
          note: t({ comment: "On an AI assistant card that unblocks a person: what changes. 'their' is that one person, whose gender is unknown: avoid gendered forms.", message: "You'll see their invitations again, including any still waiting." }),
          yesLabel: t({ comment: "VoiceOver only: the button that confirms an unblock on an AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown.", message: `Unblock ${person}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an unblock's AI assistant card. {person} is a person's name as they typed it: never inflect it. Their gender is unknown; avoid an adjective such as 'blocked', which shows it in some languages.", message: `Don't unblock ${person}` }),
        };
      case 'add_items':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to add # items to a list. Nothing happens until the user taps.', message: plural(count, { one: 'Add an item', other: 'Add # items' }) }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: adds the items to the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Add' }),
          doing: t({ comment: 'The Add button of an AI assistant confirmation card once tapped, while the items are on their way. Fits about 12 characters (11 in Cyrillic).', message: 'Adding…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms adding # items on an AI assistant card. {list} is a list's name as typed: never inflect it.", message: plural(count, { one: `Add an item to ${list}`, other: `Add # items to ${list}` }) }),
          noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would add # items.', message: plural(count, { one: "Don't add the item", other: "Don't add the items" }) }),
        };
      case 'rename_item':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to rename # items. Nothing happens until the user taps.', message: plural(count, { one: 'Rename an item', other: 'Rename # items' }) }),
          yes: renameYes,
          doing: renameDoing,
          note: null,
          yesLabel: t({ comment: 'VoiceOver only: the button that confirms renaming # items on an AI assistant card.', message: plural(count, { one: 'Rename the item', other: 'Rename the # items' }) }),
          noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would rename # items: they keep the names they have.', message: plural(count, { one: 'Keep the current name', other: 'Keep the current names' }) }),
        };
      case 'rename_list':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to rename a list. Nothing happens until the user taps.', message: 'Rename a list' }),
          yes: renameYes,
          doing: renameDoing,
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms renaming a list on an AI assistant card. {list} is the list's name now and {name} its new name, as typed: never inflect either.", message: `Rename ${list} to ${name}` }),
          noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would rename a list. {list} is the list's name now, as typed: never inflect it.", message: `Keep the name ${list}` }),
        };
      case 'create_list':
        return {
          title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to create a new list. Nothing happens until the user taps.', message: 'Create a list' }),
          yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: creates the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Create' }),
          doing: t({ comment: 'The Create button of an AI assistant confirmation card once tapped, while the new list is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Creating…' }),
          note: null,
          yesLabel: t({ comment: "VoiceOver only: the button that confirms creating a list on an AI assistant card. {name} is the new list's name as the assistant wrote it: never inflect it.", message: `Create the list ${name}` }),
          noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would create a list.', message: "Don't create the list" }),
        };
    }
  })();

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
          />
          <PillButton
            label={copy.yesLabel}
            visibleLabel={decision === 'confirm' ? copy.doing : copy.yes}
            variant={DANGER.includes(card.kind) ? 'danger' : 'filled'}
            size="md"
            disabled={answered || busy}
            onPress={() => onDecide('confirm')}
            style={styles.half}
          />
        </View>
      )}
    </Card>
  );
}
