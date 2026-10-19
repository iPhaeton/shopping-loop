# Translation review

Each catalog was back-translated into English by a request that never saw the English, then a second request compared the back-translation with the source and flagged changes of meaning. Written by `node scripts/translate.mjs --review`, from `translation-review.json`; do not edit by hand.

Rounds: 1 (2026-10-13), 2 (2026-10-13, 12 messages), 3 (2026-10-14, 20 messages), 4 (2026-10-14, 4 messages), 5 (2026-10-19, 3 messages).

| locale | messages reviewed | flags, first review | flags now |
|---|---|---|---|
| de | 285 | 2 | 0 |
| fr | 285 | 3 | 0 |
| es | 285 | 2 | 1 |
| it | 285 | 1 | 1 |
| pt-PT | 285 | 3 | 1 |
| sv | 285 | 2 | 0 |
| nb | 285 | 0 | 0 |
| fi | 285 | 1 | 2 |
| pl | 285 | 4 | 5 |
| cs | 285 | 3 | 1 |
| sk | 285 | 3 | 5 |
| sl | 285 | 0 | 0 |
| hr | 285 | 0 | 1 |
| hu | 285 | 0 | 2 |
| sr-Cyrl | 285 | 5 | 2 |
| be | 285 | 2 | 2 |
| ru | 285 | 2 | 5 |
| uk | 285 | 3 | 4 |
| bg | 285 | 3 | 3 |

## de

### `PT8soR` — fixed (round 4)

- **English:** "Blocked people"
- **Round 3:** "Blockiert"
  - back-translation: "Blocked"
  - reason: "Blockiert" ("Blocked") drops "people": the screen title and button no longer say they are about blocked people and read as a state.
- **Round 4:** no longer flagged.

### `tuS5Jz` — fixed (round 2)

- **English:** "Unblock"
- **Round 1:** "Freigeben"
  - back-translation: "Release"
  - reason: "Freigeben" means release or share (the app uses "Freigabe" for Sharing), not unblock, so the button reads as a different action.
- **Round 2:** no longer flagged.

### `zel8Hf` — fixed (round 2)

- **English:** "Unblocking…"
- **Round 1:** "Freigeben …"
  - back-translation: "Release …"
  - reason: "Freigeben …" means releasing or sharing rather than unblocking, so the progress label names a different action.
- **Round 2:** no longer flagged.

## fr

### `bzSI52` — fixed (round 2)

- **English:** "Discard"
- **Round 1:** "Ignorer"
  - back-translation: "Ignore"
  - reason: "Ignorer" (Ignore) suggests dismissing the banner and leaving the change pending, whereas "Discard" drops the waiting change.
- **Round 2:** no longer flagged.

### `NMVMEI` — fixed (round 3)

- **English:** "To Do First"
- **Round 1:** "À faire"
  - back-translation: "To do"
  - reason: "À faire" (To do) drops "first", so the sort-order button reads like a filter or status label instead of "to-do items go first".
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `iImVrZ` — fixed (round 3)

- **English:** "To Do Last"
- **Round 1:** "Terminés"
  - back-translation: "Done"
  - reason: "Terminés" (Done) replaces the sort order "To Do Last" with a status label that reads like a filter for done items, losing the ordering meaning.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

## es

### `NMVMEI` — fixed (round 3)

- **English:** "To Do First"
- **Round 1:** "Pendientes"
  - back-translation: "Pending"
  - reason: "Pendientes" ("Pending") drops "first", so the button reads as a pending label or filter rather than an order that puts to-do items first.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `iImVrZ` — fixed (round 3)

- **English:** "To Do Last"
- **Round 1:** "Hechos"
  - back-translation: "Done"
  - reason: The sort button label becomes "Done" ("Hechos") instead of "To Do Last", so it names a different state or filter rather than the order that puts to-do items last.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `eU-GxK` — open

- **English:** "Yes, sign out everywhere"
- **Round 3:** "Sí, cerrar sesiones"
  - back-translation: "Yes, close sessions"
  - reason: "Sí, cerrar sesiones" ("Yes, close sessions") drops "everywhere", so the button no longer says it signs out every device rather than just this one.

## it

### `QTMaez` — open

- **English:** "You joined"
- **Round 1:** "Accettato"
  - back-translation: "Accepted"
  - reason: "You joined" says the person is now a member of the list, but the translation only says the invitation was "Accepted", dropping both "you" and the joining.

## pt-PT

### `-54dx9` — open

- **English:** "{name} (you)"
- **Round 1:** "{name} (eu)"
  - back-translation: "{name} (me)"
  - reason: The English labels the user's own row "(you)", addressing the reader, but "(eu)" means "(me)", switching to first person.

### `NMVMEI` — fixed (round 3)

- **English:** "To Do First"
- **Round 1:** "Pendentes"
  - back-translation: "Pending"
  - reason: "Pendentes" ("Pending") drops "first", so the button reads like a filter for pending items rather than a sort that puts to-do items first.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `iImVrZ` — fixed (round 3)

- **English:** "To Do Last"
- **Round 1:** "Feitos"
  - back-translation: "Done"
  - reason: "Feitos" ("Done") drops the ordering and reads like a filter for done items rather than a sort that puts to-do items last.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

## sv

### `bzSI52` — fixed (round 2)

- **English:** "Discard"
- **Round 1:** "Ignorera"
  - back-translation: "Ignore"
  - reason: "Ignorera" (Ignore) suggests leaving the waiting change alone rather than discarding it, which is a different action.
- **Round 2:** no longer flagged.

### `d2Vli_` — fixed (round 2)

- **English:** "Discard my change"
- **Round 1:** "Ignorera min ändring"
  - back-translation: "Ignore my change"
  - reason: "Ignorera min ändring" (Ignore my change) suggests leaving the waiting change alone rather than dropping it, which is a different action from "Discard my change".
- **Round 2:** no longer flagged.

## fi

### `dEgA5A` — open

- **English:** "Cancel"
- **Round 1:** "Kumoa"
  - back-translation: "Undo"
  - reason: "Kumoa" means "Undo", which reverses an action, whereas "Cancel" closes the confirm or editor without doing anything.

### `eU-GxK` — open

- **English:** "Yes, sign out everywhere"
- **Round 3:** "Kirjaa kaikki ulos"
  - back-translation: "Sign out all"
  - reason: The translation drops the "Yes," confirmation and the "everywhere" (all devices) sense; "Kirjaa kaikki ulos" reads as signing out everyone rather than signing this account out on every device.

## pl

### `k4Zerb` — open

- **English:** "No lists yet"
- **Round 1:** "Brak list"
  - back-translation: "No lists"
  - reason: "Brak list" ("No lists") drops "yet", losing the sense that lists are expected to come.

### `HbXReU` — open

- **English:** "No notifications yet"
- **Round 1:** "Brak powiadomień"
  - back-translation: "No notifications"
  - reason: "Brak powiadomień" ("No notifications") drops "yet", losing the sense that notifications are expected to come.

### `Z8lGw6` — open

- **English:** "Share"
- **Round 3:** "Wyślij"
  - back-translation: "Send"
  - reason: The English "Share" became "Send", a different action from sharing or opening who has access to the list.

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 1:** "Do zrobienia"
  - back-translation: "To do"
  - reason: "Do zrobienia" means only "To do" and drops "first", so the button no longer says that to-do items are sorted to the top.
- **Round 2:** no longer flagged.
- **Round 3:** "Do kupienia"
  - back-translation: "To buy"
  - reason: "To buy" drops "first", so the label no longer says this sorts to-do items to the top and could read as a filter.

### `iImVrZ` — open

- **English:** "To Do Last"
- **Round 1:** "Zrobione"
  - back-translation: "Done"
  - reason: "Zrobione" ("Done") replaces "To Do Last" with a different label that no longer states the to-do items go last.
- **Round 2:** no longer flagged.
- **Round 3:** "Kupione"
  - back-translation: "Bought"
  - reason: "Bought" drops the sense of putting to-do items last (done items first), so the label no longer reads as a sort order and could read as a filter.

## cs

### `6GFsYk` — open

- **English:** "{name}'s invitation will be withdrawn."
- **Round 1:** "Pozvánka bude odvolána a {name} ji už nebude moci přijmout."
  - back-translation: "The invitation will be revoked and {name} will no longer be able to accept it."
  - reason: The translation adds a claim that {name} will no longer be able to accept the invitation, which the English does not say.

### `NMVMEI` — fixed (round 3)

- **English:** "To Do First"
- **Round 1:** "Nehotové"
  - back-translation: "Not done"
  - reason: The button reads only "Not done" and loses "first", so it no longer says that items still to do are sorted to the top.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `iImVrZ` — fixed (round 3)

- **English:** "To Do Last"
- **Round 1:** "Hotové"
  - back-translation: "Done"
  - reason: The button reads only "Done" and loses the "to do last" ordering, so it no longer says that items still to do go to the end.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

## sk

### `Dn4OyV` — open

- **English:** "Invited"
- **Round 1:** "Pozvaní"
  - back-translation: "Invited"
  - reason: "Pozvaní" is a masculine animate plural adjective for the invited people, whose gender the app does not know.

### `XTSpu4` — open

- **English:** "Not signed in."
- **Round 1:** "Najprv sa prihláste."
  - back-translation: "Sign in first."
  - reason: The statement of a state, "Not signed in.", became an instruction, "Sign in first."

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 3:** "Nehotové"
  - back-translation: "Not done"
  - reason: "Not done" drops the ordering ("first"), so the sort button reads like a filter that shows only unfinished items rather than putting them first.

### `iImVrZ` — open

- **English:** "To Do Last"
- **Round 3:** "Hotové"
  - back-translation: "Done"
  - reason: "Done" drops the ordering ("last" for to-do items), so the sort button reads like a filter that shows only done items rather than putting them first.

### `QTMaez` — open

- **English:** "You joined"
- **Round 1:** "Prijatá"
  - back-translation: "Accepted"
  - reason: "You joined", a statement that the person is now a member, became "Accepted", a label about the invitation that no longer says the person joined.

## hr

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 3:** "Neobavljeno"
  - back-translation: "Not done"
  - reason: The English sorts unfinished items to the top, but "Neobavljeno" ("Not done") is just a state label and drops the "first" ordering, so it no longer says what the sort does.

## hu

### `PT8soR` — fixed (round 4)

- **English:** "Blocked people"
- **Round 3:** "Letiltottak"
  - back-translation: "Blocked (by them)"
  - reason: "Letiltottak" means people who blocked you ("they blocked"), not the people you have blocked.
- **Round 4:** no longer flagged.

### `LjZ75T` — open

- **English:** "Show deleted"
- **Round 3:** "Törölt elemek"
  - back-translation: "Deleted items"
  - reason: The switch label names only deleted items, but on the Lists screen it shows deleted lists.

### `eU-GxK` — open

- **English:** "Yes, sign out everywhere"
- **Round 3:** "Igen, mindenhonnan"
  - back-translation: "Yes, from everywhere"
  - reason: "Yes, from everywhere" drops the sign-out action, so the button no longer says what it confirms.
- **Round 4:** "Igen, kijelentkezem"
  - back-translation: "Yes, I'll sign out"
  - reason: The translation drops "everywhere", so the button no longer says it signs out every device, only that the person will sign out.

## sr-Cyrl

### `jxIZ0A` — fixed (round 2)

- **English:** "Set {name} to owner"
- **Round 1:** "Улога особе {name}: власник"
  - back-translation: "Role of {name}: owner"
  - reason: The English is an action ("Set {name} to owner"), but the translation is a label stating the role ("Role of {name}: owner"), so it describes a current state instead of the action.
- **Round 2:** no longer flagged.

### `rQScU1` — fixed (round 2)

- **English:** "Set {name} to reader"
- **Round 1:** "Улога особе {name}: читалац"
  - back-translation: "Role of {name}: reader"
  - reason: The English is an action ("Set {name} to reader"), but the translation is a label stating the role ("Role of {name}: reader"), so it describes a current state instead of the action.
- **Round 2:** no longer flagged.

### `KaNUsm` — fixed (round 2)

- **English:** "Set {name} to writer"
- **Round 1:** "Улога особе {name}: уредник"
  - back-translation: "Role of {name}: editor"
  - reason: The English is an action ("Set {name} to writer"), but the translation is a label stating the role ("Role of {name}: editor"), so it describes a current state instead of the action.
- **Round 2:** no longer flagged.

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 1:** "Преостало"
  - back-translation: "Remaining"
  - reason: "To Do First" became "Remaining", which drops the sort order (to-do items placed first) and reads like a filter.
- **Round 2:** no longer flagged.
- **Round 3:** "Неготово"
  - back-translation: "Not done"
  - reason: The sort button now reads as a 'Not done' state or filter and loses the meaning that to-do items are put first.

### `iImVrZ` — open

- **English:** "To Do Last"
- **Round 1:** "Обављено"
  - back-translation: "Done"
  - reason: "To Do Last" became "Done", which drops the sort order (to-do items placed last) and reads like a filter or a state.
- **Round 2:** no longer flagged.
- **Round 3:** "Готово"
  - back-translation: "Done"
  - reason: The sort button now reads as a 'Done' state or filter and loses the meaning that to-do items go last.

## be

### `2wxgft` — open

- **English:** "Rename"
- **Round 3:** "Назва"
  - back-translation: "Name"
  - reason: The translation is the noun "Name" rather than the verb "Rename", so the button no longer names the action of renaming the list.
- **Round 4:** "Змяніць"
  - back-translation: "Change"
  - reason: "Change" loses the specific action of renaming the list and could be read as editing the list in general.

### `NMVMEI` — fixed (round 3)

- **English:** "To Do First"
- **Round 1:** "Нявыкананыя"
  - back-translation: "Not done"
  - reason: The sort button now says only "Not done" and drops "first", so it reads like a filter showing only unfinished items rather than an order putting them first.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `iImVrZ` — fixed (round 3)

- **English:** "To Do Last"
- **Round 1:** "Выкананыя"
  - back-translation: "Done"
  - reason: The sort button now says only "Done" and drops the ordering, so it reads like a filter showing only finished items rather than an order putting to-do items last.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `eU-GxK` — open

- **English:** "Yes, sign out everywhere"
- **Round 3:** "Так, выйсці"
  - back-translation: "Yes, sign out"
  - reason: "Yes, sign out" drops "everywhere", losing the distinction between signing out of every device and signing out of this one only.
- **Round 4:** "Так, выйсці"
  - back-translation: "Yes, leave"
  - reason: "Yes, leave" drops "everywhere", so it no longer says that every device will be signed out.

## ru

### `2wxgft` — open

- **English:** "Rename"
- **Round 3:** "Изменить"
  - back-translation: "Edit"
  - reason: "Изменить" means "Edit", a general edit rather than the specific action of renaming the list.

### `Z8lGw6` — open

- **English:** "Share"
- **Round 3:** "Передать"
  - back-translation: "Transfer"
  - reason: "Передать" means "Transfer/hand over", which suggests handing over the list or ownership rather than sharing it.

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 1:** "Не куплено"
  - back-translation: "Not bought"
  - reason: "Не куплено" ("Not bought") drops "first", so the sort button reads like a status or filter instead of putting items still to do first.
- **Round 2:** no longer flagged.
- **Round 3:** "Не куплено"
  - back-translation: "Not bought"
  - reason: "Not bought" drops the sort order ("first") and reads as a filter or state rather than a sort that puts to-do items first.

### `iImVrZ` — open

- **English:** "To Do Last"
- **Round 1:** "Куплено"
  - back-translation: "Bought"
  - reason: "Куплено" ("Bought") loses the ordering sense of "To Do Last" and reads as a status or filter for bought items, not a sort order.
- **Round 2:** no longer flagged.
- **Round 3:** "Куплено"
  - back-translation: "Bought"
  - reason: "Bought" drops the sort order ("last") and reads as a filter or state rather than a sort that puts to-do items last.

### `dfBVKc` — open

- **English:** "Yes, delete my account"
- **Round 3:** "Удалить аккаунт"
  - back-translation: "Delete account"
  - reason: The confirming "Yes, … my" is lost, so the button reads as a plain "Delete account" action instead of an explicit confirmation.

## uk

### `2wxgft` — open

- **English:** "Rename"
- **Round 1:** "Змінити"
  - back-translation: "Change"
  - reason: The button that renames the list becomes a generic "Change" (Змінити), so the specific rename action is lost.
- **Round 2:** no longer flagged.
- **Round 3:** "Змінити"
  - back-translation: "Change"
  - reason: "Змінити" (Change) is a vaguer action than renaming the list and could be read as editing the list in general.

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 1:** "Невиконані"
  - back-translation: "Not done"
  - reason: "To Do First" becomes just "Not done", so the sort order (to-do items go first) is lost.
- **Round 2:** no longer flagged.
- **Round 3:** "Невиконані"
  - back-translation: "Not done"
  - reason: "Невиконані" (Not done) drops the idea of putting to-do items first, so the sort button reads like a filter that shows only unfinished items.

### `iImVrZ` — open

- **English:** "To Do Last"
- **Round 1:** "Виконані"
  - back-translation: "Done"
  - reason: "To Do Last" becomes just "Done", so the sort order (to-do items go last) is lost.
- **Round 2:** no longer flagged.
- **Round 3:** "Виконані"
  - back-translation: "Done"
  - reason: "Виконані" (Done) drops the ordering of to-do items last, so the sort button reads like a filter that shows only done items.

### `dfBVKc` — open

- **English:** "Yes, delete my account"
- **Round 3:** "Так, видалити"
  - back-translation: "Yes, delete"
  - reason: The confirm button drops "my account", so it no longer names what is being deleted.

## bg

### `wyHzBd` — fixed (round 2)

- **English:** "Day all day today"
- **Round 1:** "Ден през цялото денонощие"
  - back-translation: "Day around the clock"
  - reason: "Today" is lost, so the status no longer says that the light theme stays on all day only for today.
- **Round 2:** no longer flagged.

### `Ew8DOx` — fixed (round 2)

- **English:** "Night all day today"
- **Round 1:** "Нощ през цялото денонощие"
  - back-translation: "Night around the clock"
  - reason: "Today" is lost, so the status no longer says that the dark theme stays on all day only for today.
- **Round 2:** no longer flagged.

### `2wxgft` — fixed (round 3)

- **English:** "Rename"
- **Round 1:** "Ново име"
  - back-translation: "New name"
  - reason: The verb button "Rename" has become the noun phrase "New name", so it no longer names the renaming action.
- **Round 2:** no longer flagged.
- **Round 3:** no longer flagged.

### `NMVMEI` — open

- **English:** "To Do First"
- **Round 3:** "Оставащи"
  - back-translation: "Remaining"
  - reason: "Remaining" drops the idea of putting to-do items first, so the label can read as a filter that shows only remaining items rather than a sort order.

### `iImVrZ` — open

- **English:** "To Do Last"
- **Round 3:** "Отметнати"
  - back-translation: "Checked off"
  - reason: "Checked off" drops the idea of putting to-do items last, so the label can read as a filter that shows only checked items rather than a sort order.

### `dfBVKc` — open

- **English:** "Yes, delete my account"
- **Round 3:** "Изтрий акаунта"
  - back-translation: "Delete the account"
  - reason: The confirming "Yes," is lost, so the final confirm button reads as a plain command, unlike its sibling "Yes, sign out everywhere".
