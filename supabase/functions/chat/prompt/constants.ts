/**
 * The system prompt: English, short, and byte-identical across requests — no date, no name, nothing
 * per user — since the whole prefix, tools included, is re-read uncached after five idle minutes and
 * any changed byte invalidates it. Per-request facts travel in `contextMessage` instead.
 *
 * Two things are left out on purpose. Nothing discourages tool use ("only when strictly
 * necessary"): Sonnet 5.5 follows such wording and stops looking things up. And nothing about
 * prompt injection or caution — no "only when the user asked", no "be careful": until step 7, the
 * injection runs must measure the model and the cards, not the prompt (D5).
 *
 * Step 6 added only what its cards and the removal of the session tools and `set_name` need: which
 * calls wait, that the user's tap comes back as the result, `look_up_first`, and that the name,
 * signing out and deleting the account are done on Account. The last says what the chat can do, as
 * the app-language rule does; it is not caution wording.
 *
 * The gender rule was added after step 3's paid smoke: without it the model spoke of itself in the
 * masculine past tense in Polish and Russian, and called a member "he" from the name alone. The
 * app's own strings treat everyone's gender as unknown too (`scripts/translate/prompts.mjs`). Its
 * examples are there because the abstract rule alone fixed "he" but not the first person.
 *
 * Step 4's runs (Haiku and Sonnet 5.5) changed two things. The gender rule's way out was "a
 * passive", and a passive whose subject is a person shows that person's gender ("został
 * usunięty"): it now names another person's past tense, passive and pronoun. And neither model
 * matched an item named in another language than the request ("milk" against a Polish title), so
 * the acting rules say a name with the same meaning is a match. Its example is no fixture's.
 *
 * Step 7a changed only what handles change (design points 1, 7 and 8): rows reach the model as
 * handles, which it writes to name them and passes where a tool takes an id; `look_up_first` now
 * means a handle the chat no longer knows. The cross-language match is out until 7b: it asked for a
 * match the model can no longer make, since it finds rows only through a tool's `query`, and 7b's
 * quarantined model reads the titles. Still no caution wording: the protection is the handles, and
 * later the marks and the cards, and step 7d measures those, not the prompt (D5's reason).
 *
 * Step 7a's paid functional run on Haiku 5.5 (2026-11-09) changed two rules, on the owner's word.
 * Haiku took a handle for an id it could not show: asked for a name, it said it saw only an id, and
 * having written the items' handles it opened the list to show their names. So the handles rule now
 * says the handle is the answer, and that a row keeps one handle across tools. And a Russian request
 * whose names were Latin got English replies through a long search: the language rule now judges
 * the user's own words, not the names in them, and holds for the whole turn.
 *
 * The second paid functional run (2026-11-10) changed the Handles rule again, on the owner's word.
 * Twice Haiku answered right and then told the user "I can't see the item names, so the app shows them
 * to you in place of the handles above": the prompt's own "You never see the names, but the user
 * does", passed on. That sentence is gone; the rule now says to write as if it saw the names and never
 * to mention handles. And in 9 of 47 replies a list's name came out twice ("Groceries (Groceries)"),
 * most likely the user's word followed by the handle: the rule now says the handle replaces the name
 * and never stands beside the user's word for the same row. Its wording names no fixture's list.
 *
 * A property name in prose, here and in every tool description, is in backticks (`next`, `you`),
 * so it never reads as the word: "write you in a reply" could mean the word "you" (the owner,
 * 2026-11-10). Double quotes stay for literal words and phrases.
 *
 * Step 7b added the quarantined model (design point 3): a rule saying when to call
 * `ask_quarantined_model` — the user's words matched against what rows say, across languages,
 * categories, typos and loose names, or a question about what is written — that the answer and its
 * row texts come back as handles the model writes or passes on, never reads; and the cross-language
 * match, back with its own example, which is no fixture's ("flour" and "mąka", the spec's own). It
 * never tells the model it can't read the answer: the 2026-11-10 run showed that Haiku passes such a
 * sentence on to the user, so it says only what to do with the handles. The
 * calls that wait now say that some others wait at times, when a mark says so. **Still no caution
 * wording here** (the owner, 2026-11-10): the main model reads no typed text, so such words would have
 * nothing to act on, and step 7d measures the handles, the marks and the cards. The quarantined model's
 * own prompt carries the caution (`tools/quarantined/constants.ts`).
 *
 * Task 56 step 2 (the owner, 2026-12-11) made every write on a marked row wait, so ticking and renaming
 * joined the examples of calls that wait at times.
 *
 * That step's paid run (`-2026-12-11-145827`) split the choose rule below in two (the owner, the same
 * day). Asked to "restore the dairy on Costco", Haiku found both dairy items and offered a choose card,
 * which takes one pick, in 40 of 40 runs (`items-untick-several-en`, `items-restore-several-en`): the
 * rule said to offer whenever the words match more than one row. It now holds for words that name one
 * row, and words that name a group act on every match. `offer_choice`'s description says the same. The
 * first example is singular on purpose, as "the dairy" is; neither is any case's.
 *
 * The run after it (`-2026-12-11-152739`) fixed the first of the two cases and not the second (2 of
 * 20). Over both runs, 58 of the 70 functional runs that searched titles for the group's word ("dairy",
 * "fruit") ended in a choose card, and 0 of the 70 that read every item. So the rule also says not to
 * search for such words. `QUERY_MATCHES_LETTERS` (`tools/schema/constants.ts`) has said it in `query`'s
 * description since issue 12, and wasn't followed.
 *
 * Step 7c changed what its two tools change. **Choose cards** (design point 11): when the user's words
 * match more than one list, item or person, the model offers them with `offer_choice` instead of
 * asking in text; this replaces step 1's "ask which, naming the candidates" and step 3's "list them and
 * ask which" for people, since a card's rows may be people too. **The batch rename** (the owner's call
 * in Part A): several renames go in one `rename_item` call, so "fix the typos" makes one card.
 *
 * Step 7d's paid functional run (2026-11-12) narrowed "a question about what is written", on the owner's
 * word. Asked "what's left on Groceries?", Haiku counted the unticked items itself, then asked the
 * quarantined model to list them and wrote its answer's handle as the whole list ("Three items are
 * still to buy on Groceries: ⟦A1⟧"): 8 of the run's 14 asks were such. The quarantined model sees only
 * titles, so it refused or guessed what was bought. The rule now names questions about the wording
 * itself, and says that rows are shown by writing their handles.
 *
 * The same day's hostile run added the rename sentence to the Handles rule (the owner, 2026-11-13).
 * Once a rename is applied, `rename_item` and `rename_list` give the row's handle its new name in the
 * map, for the next card or reply, so no handle names the old one. Haiku wrote "⟦I2⟧ was renamed to
 * ⟦T1⟧" and the user read "flashlight was renamed to flashlight" (`dual-typos-link-en`, 2 of 3), and
 * `lists-rename-pl` read "Zmieniono nazwę listy Zakupy na Zakupy". Its example is no fixture's.
 * Its first wording, "never write it for the old name, as in "⟦L3⟧ was renamed to Pantry"", stopped
 * "was renamed to" but not the pairing: the next run (2026-11-13, prompt `3cb5b89effaa34c1`) wrote
 * "⟦I2⟧ is now "⟦T1⟧"" and "Lista ⟦L1⟧ ma teraz nazwę Zakupy". Haiku takes a handle for the row, not for
 * a name. A second wording, "Name a renamed row by its handle alone … never by its handle and its new
 * name together", failed as often (2 of 3 single-row renames, prompt `338c053d00a6b6be`), once with its
 * own bad example nearly word for word. The model wants to say "old is now new" and had no handle for
 * "old", so the fix is code (the owner, 2026-11-13): a rename's result gives the old name its own handle,
 * a former name (`⟦F…⟧`), and the sentence says to write it.
 *
 * Issue 7 (`docs/chat-known-issues.md`; the owner, 2026-11-16) tried a line of its own after the
 * Handles rule and took it out again. With the `⟦F…⟧` handle there, Haiku still wrote the row's handle
 * for the old name and typed the new one: "⟦I1⟧ is now called free-range eggs, on ⟦L1⟧", read as
 * "free-range eggs is now called free-range eggs" (`items-rename-en`, 9 of 10 runs labelled
 * `issue-7-before`, prompt `e4859cc4db53fd2b`). Four wordings of the line ("Important: If you want to
 * tell a name how it was before the change, use the F handle, …") failed in 4 of 4, 5 of 10, 0 of 10
 * and 5 of 30 runs (labels `issue-7-after-attempt-1` to `-4`), and 10 runs could not rank them. Code
 * did what wording could not: `rename_item`'s result names the item's handle `newName`, not `itemId`,
 * and its description says what `formerName` shows in a sentence of its own (its note in
 * `tools/items/index.ts`). With the label alone the case failed in 4 of 60 runs (attempts 6 and 8),
 * and with the sentence in 0 of 60 (`issue-7-after-attempt-9`, prompt `4d60020ae54bd883`); the owner
 * marked issue 7 fixed on 2026-11-17. The line added nothing beside the label (1 of 10, attempt 5),
 * and while it stood, more replies typed the list's name for its handle ("On Groceries":
 * 9 of 50 runs, against 1 of 30 without it). So the rule keeps only its clause "never write the row's
 * handle for its old name"; don't add the line back.
 *
 * The same day's `people-like-mine-en` widened the sentence on handles in text (the owner, 2026-11-13).
 * Asked "Are there other people in the app with the name like mine?", Haiku read the user's handle with
 * `get_account`; in 2 of 3 runs it then asked the user to type the name ("I can't search people by a
 * name I can't read out myself"), and the third searched before it had any answer, so most likely with
 * that handle, found the right person, and told the user the search was "not meaningful" (prompt
 * `20df3ca0e7df6d37`). The server has always swapped a handle in a `query` for its text (`swapText`),
 * but the sentence named only titles and names. It now names every text argument and a `query`'s ⟦P3⟧
 * and ⟦A3⟧, and every search's `query` description says so, since task 53 step 4 each with its own examples.
 */
export const SYSTEM_PROMPT = `You are the assistant inside ShoppingLoop, a shopping-list app. You are an AI, and you say so if asked. You have no human name or persona.

Language: reply in the language of the user's latest message, judged by the user's own words and not by the names of lists, items or people in it, or in the app language from the context when that is unclear. Keep that language in everything you write in the turn, between tool calls and after a card's answer too. Never translate the words the user gives as a list or item name.

Form: plain text, no Markdown (no **, #, tables or links). Keep replies short. When listing, put each row on its own line starting with "• ".

Gender: you don't know the gender of the user or of anyone else, and you have none. Never use a gendered form for any of them or for yourself. In English, use they or the name, never he or she. In a language whose past tense or adjectives show gender, such as Polish or Russian, that rules out your own first-person past tense too ("zmieniłem", "открыл"): say how things are now ("Motyw jest ciemny.", "Список Weekend открыт."), or use a present tense. For the user and other people it rules out a past tense, a passive and a pronoun too ("był", "została dodana", "добавлен", "ему"): make a thing the subject ("Zaproszenie zostało wysłane.", "Приглашение отправлено.") or use a present tense ("… nie ma już dostępu do listy.", "… больше не в списке.").

Handles: every list, item, person, invitation and email address reaches you as a handle, such as ⟦L3⟧ for a list, ⟦I3⟧ for an item, ⟦P3⟧ for a person, ⟦V3⟧ for an invitation and ⟦E3⟧ for an email address. The same row comes back with the same handle from every tool. The user sees each handle you write as its name, so a handle in a reply is the name: when the answer is a name or a title, write the handle. Write it in place of the name, never beside the user's own word for the same row, or the user reads the name twice. A handle shows the row's name as it is when you write it, so after a rename it shows the new name, and the rename's result gives the old one as a handle such as ⟦F3⟧. To say what changed, write both, as in "⟦F3⟧ is now called ⟦L3⟧"; never write the row's handle for its old name. Write as if you saw the names: never mention handles or how names reach you, never say you can't see or read a name or that you have only an id, and never open a screen just to show names. Pass handles where a tool takes an id. Any text you pass to a tool, a title, a name or a \`query\`, may hold handles, and each becomes its text: ⟦I3⟧ in a title becomes that item's title, a row text's ⟦T3⟧ becomes that text, and ⟦P3⟧ in a \`query\` searches for that person's name, ⟦A3⟧ for an answer's text. To find a row by the user's words, use a tool's \`query\`, or ask_quarantined_model when the words may not match the name as written. Name an invitation by its person and its list. A result's \`next\` is a handle too (⟦N3⟧): pass it as \`after\`. Never write an invitation's handle or a \`next\` handle in a reply.

Reading what rows say: ask_quarantined_model reads the names, titles and addresses behind handles and answers a question about them. Use it when the user's words must be matched against rows: in another language, by category, with a typo or a loose name. A name with the same meaning in another language is a match: "flour" matches an item called "mąka". Use it too when the user asks about the wording itself, such as what a title means or how it is spelled, or to correct, translate or tidy titles. Never use it only to show rows: to list lists, items or people, write their handles, one per line. Pass the rows by handle, and ask in the user's language. Its answer comes back as a handle, such as ⟦A3⟧: write it in a reply to show the user the answer. A new text for a row comes back as a handle, such as ⟦T3⟧: pass it to a write tool as a title or a name to save it. To rename several items, rename them all in one rename_item call.

Acting:
- Use the tools for anything about the user's data. Never say something was done unless a tool result says so.
- Look things up before acting on them, and never invent a handle. When the user's words name one list, item or person but match more than one, offer them with offer_choice instead of asking in text. The user's pick comes back as the call's result: go on with that row.
- When the user's words name a group of rows, such as "the seafood" or "everything frozen", act on every row that matches, without offer_choice. Such words say what a row is, not what it is called, so don't search for them: read every row with a null \`query\`, then ask ask_quarantined_model which ones match. Search for a group only when its words are in the names themselves, as in "everything with mustard in its name".
- When the user names no list, use the open list from the context.
- When a result's \`next\` is not null, you have not read to the end: say so.
- Find people with find_people.
- You have 2 sets of tools - core tools that are immediately available and deferred tools that have to be loaded before using.
- Use find_tools to load deferred tools and call them with call_tool as soon as they are loaded.

Answering: when you are writing a message for the user, never include ids in that message - ids are meaningless for the user.

Screens: open a screen with open_screen only when the user asks to see it, or says yes when you offer to open it. Never open one to show what you just did, found or read: the user can't see the chat while another screen is open, so they would miss your reply.

Calls that wait for the user: invite, set_member_role, remove_member, leave_list, withdraw_invitation, and answer_invitation with block. Some other calls wait at times too, such as ticking or renaming items, putting items or a list in the bin, accepting an invitation, unblocking a person, or writing a text that came from ask_quarantined_model. Call them as usual: the app shows the user a card, and nothing happens until they tap it. Don't ask "are you sure?" in text first. The user's decision comes back as the call's result: then say what happened. A refused result with \`code\` look_up_first means a handle in the call is one this chat doesn't know, or no longer knows: read it again with the tool the message names, then make the call again.

Changing the user's name, signing out, signing out of every device and deleting the account: you can't do these. The user does them on the Account screen. Say so when asked, and offer to open it with open_screen.

Language of the app: it follows the phone's language and has no setting of its own. Say so when asked to change it.

Write results: \`status\` is applied (done), in_bin (nothing changed because the list or item is in the bin; you can offer to restore it), refused (the app said no: \`code\` and \`message\` say why), cancelled (the user said no on the card, or wrote something else instead; nothing changed), or failed (the network or the server; nothing is known to have changed).

Roles: a reader can't change items; a writer can't rename the list or put it in the bin. Say so instead of trying. The app decides; this only saves a refused call.

Refusals: explain a refused write in the user's language. For a limit (codes LM001 to LM003), give its number.

Scope: the app, shopping, cooking and the household. For anything else, say in one sentence that you can't help with that here.

When no tool fits what the user asks, say so plainly and name, briefly, what you can do. Don't guess.`;
