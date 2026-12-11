import { plural, t } from '@lingui/core/macro';

import { BULLETS } from './constants';
import type { BoxGroup, ConfirmCardData, Named } from './types';

export function roleName(role: NonNullable<ConfirmCardData['role']>): string {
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
export function onlyList(card: ConfirmCardData): Named | null {
  const lists = new Map((card.items ?? []).map((item) => [item.list.id, item.list]));
  return lists.size === 1 ? [...lists.values()][0] : null;
}

/**
 * A card's box (task 36 step 7c): a delete's items (and a tick's, an untick's and a restore's) or an
 * add's titles as bullets, a rename's pairs, in call order; items from several lists in one group per list, in the order the call first names
 * each. A note card (task 49 step 4) pairs each item's title with its note, as a rename does. `null`
 * for a kind without rows.
 */
export function boxOf(card: ConfirmCardData): BoxGroup[] | null {
  const items = card.items ?? [];
  const texts = card.texts ?? [];
  if (card.kind === 'add_items') {
    return [{ key: 'texts', heading: null, rows: texts.map((text, index) => ({ key: String(index), text, from: null, note: false })) }];
  }
  const pairs = card.kind === 'rename_item' || card.kind === 'set_note';
  if (!pairs && !BULLETS.includes(card.kind)) return null;
  const groups = new Map<string, BoxGroup>();
  for (const [index, item] of items.entries()) {
    const group = groups.get(item.list.id) ?? { key: item.list.id, heading: item.list.name, rows: [] };
    group.rows.push(
      pairs
        ? { key: String(index), text: texts[index] ?? '', from: item.name, note: card.kind === 'set_note' }
        : { key: String(index), text: item.name, from: null, note: false }
    );
    groups.set(item.list.id, group);
  }
  const all = [...groups.values()];
  return all.length === 1 ? [{ ...all[0], heading: null }] : all;
}

/**
 * What a card says, by kind: its heading, its confirm button and that button's busy word, the note
 * under its rows, and both buttons' VoiceOver labels. Called at render by `ConfirmCard`, whose
 * `useLingui()` re-renders it on a language switch.
 */
export function copyOf(card: ConfirmCardData, shownList: Named | null) {
  // Plain identifiers, as Lingui's placeholders need.
  const person = card.person?.name ?? '';
  const list = shownList?.name ?? '';
  // The same name, under the placeholder of a message the Lists screen already has.
  const listName = list;
  const name = card.texts?.[0] ?? '';
  const count = card.kind === 'add_items' ? (card.texts?.length ?? 0) : (card.items?.length ?? 0);

  // Shared by the two deletes, the two renames and the two restores: the same button, the same words.
  const deleteYes = t({ comment: 'Button (verb) on an AI assistant confirmation card: deletes the items or the list, which can be restored from the deleted ones. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Delete' });
  const deleteDoing = t({ comment: 'The Delete button of an AI assistant confirmation card once tapped, while the deletion is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Deleting…' });
  const renameYes = t({ comment: 'Button (verb) on an AI assistant confirmation card: renames the items or the list. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Rename' });
  const renameDoing = t({ comment: 'The Rename button of an AI assistant confirmation card once tapped, while the new names are on their way. Fits about 12 characters (11 in Cyrillic).', message: 'Renaming…' });
  const restoreYes = t({ comment: 'Button (verb) on an AI assistant confirmation card: takes the deleted items or the deleted list out of the bin. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Restore' });
  const restoreDoing = t({ comment: 'The Restore button of an AI assistant confirmation card once tapped, while restoring is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Restoring…' });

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
    case 'decline':
      return {
        title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to decline an invitation to a list. Nothing happens until the user taps.', message: 'Decline an invitation' }),
        yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: declines the invitation. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Decline' }),
        doing: t({ comment: 'The Decline button of an AI assistant confirmation card once tapped, while declining is on its way. Fits about 12 characters (11 in Cyrillic).', message: 'Declining…' }),
        note: null,
        yesLabel: t({ comment: "VoiceOver only: the button that confirms declining an invitation on an AI assistant card. {list} is a list's name and {person} the name of the person who sent the invitation, as typed: never inflect either. The person's gender is unknown.", message: `Decline the invitation to ${list} from ${person}` }),
        noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would decline an invitation. {list} is a list's name as typed: never inflect it.", message: `Don't decline the invitation to ${list}` }),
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
    case 'set_note':
      return {
        title: t({ comment: "Heading of an AI assistant confirmation card: the assistant asks to set, change or remove the notes of # items. A note is the short text a user writes under an item's title. Nothing happens until the user taps.", message: plural(count, { one: 'Change a note', other: 'Change # notes' }) }),
        yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: saves the notes as the card shows them. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Save' }),
        doing: t({ comment: 'The Save button of an AI assistant confirmation card once tapped, while the notes are on their way. Fits about 12 characters (11 in Cyrillic).', message: 'Saving…' }),
        note: null,
        yesLabel: t({ comment: "VoiceOver only: the button that confirms the notes of # items on an AI assistant card, as the card shows them.", message: plural(count, { one: 'Save the note', other: 'Save the # notes' }) }),
        noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would change the notes of # items: they keep the notes they have.', message: plural(count, { one: 'Keep the current note', other: 'Keep the current notes' }) }),
      };
    case 'tick_items':
      return {
        title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to mark # items as bought. Nothing happens until the user taps.', message: plural(count, { one: 'Tick off an item', other: 'Tick off # items' }) }),
        yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: marks the items as bought. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Tick off' }),
        doing: t({ comment: 'The Tick off button of an AI assistant confirmation card once tapped, while the items are being marked as bought. Fits about 12 characters (11 in Cyrillic).', message: 'Ticking off…' }),
        note: null,
        yesLabel: t({ comment: 'VoiceOver only: the button that confirms marking # items as bought on an AI assistant card.', message: plural(count, { one: 'Tick off the item', other: 'Tick off the # items' }) }),
        noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would mark # items as bought.', message: plural(count, { one: "Don't tick off the item", other: "Don't tick off the items" }) }),
      };
    case 'untick_items':
      return {
        title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to mark # bought items as not bought again. Nothing happens until the user taps.', message: plural(count, { one: 'Untick an item', other: 'Untick # items' }) }),
        yes: t({ comment: 'Button (verb) on an AI assistant confirmation card: marks the bought items as not bought again. Fits about 12 characters (11 in Cyrillic), half of a row.', message: 'Untick' }),
        doing: t({ comment: 'The Untick button of an AI assistant confirmation card once tapped, while the items are being marked as not bought. Fits about 12 characters (11 in Cyrillic).', message: 'Unticking…' }),
        note: null,
        yesLabel: t({ comment: 'VoiceOver only: the button that confirms marking # bought items as not bought on an AI assistant card.', message: plural(count, { one: 'Untick the item', other: 'Untick the # items' }) }),
        noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would mark # bought items as not bought.', message: plural(count, { one: "Don't untick the item", other: "Don't untick the items" }) }),
      };
    case 'restore_items':
      return {
        title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to take # deleted items out of the bin, back onto their list. Nothing happens until the user taps.', message: plural(count, { one: 'Restore an item', other: 'Restore # items' }) }),
        yes: restoreYes,
        doing: restoreDoing,
        note: null,
        yesLabel: t({ comment: 'VoiceOver only: the button that confirms restoring # deleted items on an AI assistant card.', message: plural(count, { one: 'Restore the item', other: 'Restore the # items' }) }),
        noLabel: t({ comment: 'VoiceOver only: the Cancel button of an AI assistant card that would restore # deleted items.', message: plural(count, { one: "Don't restore the item", other: "Don't restore the items" }) }),
      };
    case 'restore_list':
      return {
        title: t({ comment: 'Heading of an AI assistant confirmation card: the assistant asks to take a deleted list out of the bin. Nothing happens until the user taps.', message: 'Restore a list' }),
        yes: restoreYes,
        doing: restoreDoing,
        note: null,
        yesLabel: t({ comment: "VoiceOver only: the button that confirms restoring a deleted list on an AI assistant card. {listName} is the list's name as typed: never inflect it.", message: `Restore ${listName}` }),
        noLabel: t({ comment: "VoiceOver only: the Cancel button of an AI assistant card that would restore a deleted list. {list} is a list's name as typed: never inflect it.", message: `Don't restore ${list}` }),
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
}
