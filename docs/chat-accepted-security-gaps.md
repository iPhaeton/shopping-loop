# Accepted security gaps in the chat redesign

The chat redesign in [backlog/chat-refactoring.md](../backlog/chat-refactoring.md) protects the AI
chat against planted text: a list name, an item title or a person's name that someone else typed in
order to make the chat do something the user didn't ask for. It was built in task 36's steps 7a–7c,
between 2026-11-09 and 2026-11-12.

This file lists the ways planted text could still get an action through without the user's
confirmation, which the owner accepted on 2026-11-08, and why. Point numbers refer to the design.

## How the design defends

- **The main model** talks to the user and calls the tools. It never sees what people typed: every
  list, item and person reaches it as a handle, a short stand-in for the row, and the server swaps
  handles for names in its replies (points 1 and 7).
- **The quarantined model** reads the real text when the main model asks it a question about some
  rows, but it has no tools. It answers with the rows it picks and a text, and the main model gets
  only their handles (point 3).
- **Marks.** Every row the quarantined model was shown is marked, and so is every answer it gives.
  Since task 56 (2026-12-11), so is every row a search found by only part of its name, and the item of
  every note the quarantined model was shown. A tool's output carries the marks of its inputs, and an
  item also counts as marked while its list is. A mark stays until the user picks or confirms that row
  on a card (point 4). Confirming a card about items also clears the mark on their lists.
- **Cards.** A card is the confirmation the phone shows before a call runs. Six calls always wait
  for one: invite, role change, remove a member, leave a list, withdraw an invitation, and block.
  Since task 56 every other call that changes the user's data waits when it holds a marked handle: a
  row it acts on, or one inside the text it writes. Until then ticking, restoring and declining never
  waited, and adding or renaming waited only for marked text.

Each gap below is a way around these defences.

## 1. A yes-or-no answer about other rows

**What can happen.** The user writes "If any of my lists has alcohol in it, delete Party." The main
model asks the quarantined model about the other lists, and planted text in one of them makes it
answer yes. The main model deletes Party, and no card appears.

**Why the defences miss it.** Marks follow the rows the quarantined model was shown, and Party
wasn't one of them. The answer decided whether the action happens, not which row it touches, and
nothing tracks that.

**Why it is accepted.** The user named the row, and planted text only decides whether the action
happens. The six actions above still always wait for a card. The rest are deleting lists and items,
which go to the bin and can be restored from there, accepting an invitation, unblocking a person,
copying or moving items, and the other changes to lists and items. Closing the gap would mean a card
for every such action after any question to the quarantined model.

## 2. A row recognised after its marked handle was dropped

**What can happen.** Long after the quarantined model picked an item, the user says "delete that
one." The main model reads the list again, finds the item, and deletes it without a card.

**Why the defences miss it.** The conversation keeps at most 2,000 handles, or 300 KB of them. The
oldest drop, and their marks drop with them (point 6). A dropped row that is read again gets a new
handle with no mark. The main model can't see the item's title, but it can tell it is the same item
from the fields it does see, such as the exact time the item was added.

**Why it is accepted.** It needs many newer handles first. With short names that is 2,000. With long
names the 300 KB cap drops the oldest sooner: after about 1,640 handles of 100-character names, or
about 1,080 in Cyrillic (measured on 2026-11-09). A chat that has read that many rows is likely near
its other limit, 60,000 tokens of input to the model, after which the app offers a new chat. That is
an estimate from 2026-11-12, not yet measured on a real chat. The 900 KB size limit isn't near: a
chat with a full map measured about 400–520 KB. Closing the gap would need a separate list of the
real ids of dropped marked rows, with a cap of its own.

## 3. Two rows with the same name on a choose card

**What can happen.** The user asks to add items to Lidl. They have their own Lidl list, and someone
shared a second list called Lidl with them. The choose card asks "Which Lidl?" and shows two rows
that look the same. The user picks the shared one by mistake, and the items land in a list the other
person can read. Picking a row also clears its mark, so later actions on that list run without the
cards a mark would bring.

**Why the defences miss it.** A choose card shows only names (point 11). List names and item titles
aren't unique; only people's names are.

**Why it is accepted.** The owner chose to keep choose cards as point 11 describes them. Closing it
would mean showing on each row what tells them apart, such as the owner or whether the list is
shared.

## 4. The phone can clear marks

**What can happen.** A modified app clears the marks before it sends the conversation back, and
calls that would have waited for a card run at once.

**Why the defences allow it.** The server stores nothing between requests. The whole conversation,
marks included, lives on the phone and comes back with every request (point 6).

**Why it is accepted.** Only the signed-in user holds their conversation, so clearing a mark only
skips their own confirmation. Today's chat trusts the phone the same way with the names its cards
show.
