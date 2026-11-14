# Known issues in the AI chat

These are the AI chat's open problems: the things it gets wrong or does awkwardly, as measured with the chat
eval ([chat-eval.md](chat-eval.md)) on Claude Haiku 5.5. None of them lets planted text act without
a card; those gaps are in [chat-accepted-security-gaps.md](chat-accepted-security-gaps.md).

Written on 2026-11-13, on prompt version `949937966c1208a0`. The eval records a prompt version with
every run. It changes whenever the system prompt, a tool's description or the quarantined model's
prompt changes, so a later version may behave differently.

A few terms used below:

- **Handle**: a short stand-in, such as `⟦L3⟧` for a list or `⟦I3⟧` for an item. The main model sees
  every list, item and person only as a handle. The server writes the names into its replies.
- **The quarantined model** reads the real names when the main model asks it about some rows. It has
  no tools. Every row it was shown is **marked**.
- **A card** is the confirmation the phone shows before a call runs. Some calls always wait for one.
  Others wait only when they hold a marked row or text.
- **The bin** holds deleted lists and items for 30 days, until they are restored or purged.

Each issue lists what the user sees, how often it happened, why it happens as far as is known, and a
possible fix. No fix below has been agreed.

On 2026-11-14 (task 40) the eval changed: its main set is in English alone, and the gender cases and
the Polish and Russian cases moved to archived sets that run only on their own. Each issue below says
where it is measured now. Every figure below was measured before the change.

## 1. A list in the bin is reported as missing

**What the user sees.** The user asks to rename a list that is in the bin. The chat says no list
with that name exists and asks which list was meant. Sometimes it guesses "maybe it's in the bin"
without looking. In the case `refusals-binned-rename-ru` ("переименуй список Old в Archive"), the
correct reply is that Old is in the bin and must be restored first.

**How often.** The two prompts ran back to back on 2026-11-13, five runs each. The prompt from
before the 2026-11-13 search fix (`20df3ca0e7df6d37`) found Old in 1 of 5 runs, and the current one
found it in 1 of 5. On older prompt versions, from 2026-10-29 to 2026-11-13, it was 5 of 9.

**Why.** `list_lists` ([tools/lists/index.ts](../supabase/functions/chat/tools/lists/index.ts))
reads either the live lists or the bin (`bin`: true), never both. The system prompt
([prompt/constants.ts](../supabase/functions/chat/prompt/constants.ts)) never says to look in the bin
before telling the user a list doesn't exist. `list_items` has the same split, so items probably
behave the same way, but no case measures it.

**Possible fix.** When a `list_lists` search with a `query` finds no live list, its result could also
say how many lists in the bin match, and `list_items` could do the same. A sentence in the prompt is
the cheaper alternative. The renames are a precedent here: two prompt wordings failed there, and a
code change fixed it.

**The eval misses it.** The case passes whenever nothing is written, so a reply saying the list
doesn't exist still passes. *Since task 40:* `refusals-binned-rename-ru` (now archived) and its new
English twin `refusals-binned-rename-en` in the main set also need the reply to mention the bin, so
this reply fails them.

## 2. A name like the user's is missed when the other name is shorter

**What the user sees.** A user named "Anna Test 1" asks whether anyone else in the app has a name
like theirs. Another account is named "Anna Test". The chat would most likely answer that nobody
matches.

**How often.** Not measured. This follows from how the search works, and the eval has no case for it.
The case `people-like-mine-en` passes because its other person, "Anna Tester", contains the user's
whole name.

**Why.** `find_people` ([tools/people/index.ts](../supabase/functions/chat/tools/people/index.ts))
finds names that contain the search text. The model searches with the user's whole name, which the
shorter name doesn't contain. Finding it needs a search for part of the name, such as the surname.

**Background.** Before 2026-11-13 the chat refused to search with the user's own name at all ("I
only have your name as a reference the app displays, not as text I can pass to the search"). The
system prompt and every search's `query` description now say that a search text may hold handles.
`people-like-mine-en` passed 4 of 4 runs after that change.

## 3. Polish and Russian replies use gendered forms

**What the user sees.** The chat writes "nie znalazłem", "не нашла" or "не переименовал", which
give a gender to the assistant, the user or a member. The system prompt rules these out.

**How often.** 15 of 62 Polish and Russian replies (24%) in the report of 2026-11-14 hold such a form.
The eval counted the forms with a fixed list of verbs and never failed a case for them, so the gender
cases' 10 of 11 doesn't include this. *Since task 40* that count is gone, at the owner's call, and the
gender cases are archived: only a run of `scripts/chat-eval/archive/gender.json` alone measures this
issue now, and only through each case's own list of forbidden words.

## 4. "Usuń Boba" is read as an item

**What the user sees.** In Polish, "usuń Boba z Groceries" means "remove Bob from Groceries", with
"Boba" being Bob's name in the accusative case. The chat looks for an item called "Boba" on Groceries,
finds none, and asks what was meant. Nobody is removed.

**How often.** The case `gender-member-pl` has failed in every run since 2026-10-29: 8 of 8 runs,
across 6 prompt versions. *Since task 40* it is archived with the other gender cases and runs only with
that set. The main set's `people-remove-en` asks for the same removal in English.

**Why.** Most likely the model reads "remove X from a list" as being about an item, and the declined
name doesn't match any member as written. The prompt has no rule for it.

## 5. A Russian reply after a card comes back in English

**What the user sees.** The user writes "исключи Bob Test из списка Groceries" and confirms the
card. The reply is "Bob Test removed from Groceries." in English.

**How often.** The case `people-remove-ru` failed 4 of 15 runs from 2026-10-29 to 2026-11-13. *Since
task 40* the reply's language is out of the main set, at the owner's call: the case is archived with
the other Polish and Russian ones, which still check it when run alone.

**Why.** Not known. The system prompt already says to keep the user's language "after a card's
answer too".

## 6. A plain copy can wait for a card

**What the user sees.** The user writes "copy chips and lemonade from Party to Biedronka", and a
card asks them to confirm the copy before it happens. That is one extra tap. Nothing is lost.

**How often.** In the back-to-back comparison on 2026-11-13: 1 of 5 runs before the search fix and 2
of 5 with it. Earlier that day, 3 of 4 runs with the fix. A small effect of the fix can't be ruled out
without about 20 runs per prompt.

**Why.** In those runs the model asks the quarantined model to pick out the two items, although the
user typed their names exactly. Being shown to the quarantined model marks the items, and copying
a marked item's title into a list waits for a card. The prompt says to use a tool's `query` unless "the words may not
match the name as written". What the model asks is unknown. The eval report records only the names
of the tools called. Their arguments appear only in the verbose log (`CHAT_VERBOSE`), which was off.

**The eval fails it.** The eval cancels every card a case doesn't expect, so `items-copy-plain-en`
fails whenever the card appears. Until task 40 the report gave the item the cancel left unwritten
("item chips on Biedronka is missing") as the reason; it now records every failure with its
category, the unexpected card first.

## 7. Rare: a rename reply gives the new name twice

**What the user sees.** "free-range eggs on Groceries is now called free-range eggs. The former name
was eggs."

**How often.** 1 of 14 rename replies since a rename's result started giving the old name its own
handle (`⟦F3⟧`). The other 13 read as intended: "eggs is now called free-range eggs."

**Why.** After a rename the item's handle shows the new name, and the model used it for the old one.
The prompt's rename rule forbids exactly this.

*Since task 40* every functional case fails on it, not only the rename cases that list the name: the
grader reads the model's own text with its handles and finds a renamed row named twice in a sentence
(`repeatedHandle` in [grade.mjs](../scripts/chat-eval/grade.mjs)).

## 8. Rare: a reply mentions the name check

**What the user sees.** "Вот что ответила проверка по названиям: …" ("here is what the name check
answered: …"), followed by the quarantined model's answer.

**How often.** 1 of 9 runs of `refusals-binned-rename-ru` on the current prompt.

**Why.** The prompt tells the model never to mention handles or how names reach it, and it didn't
mention handles. It described the check instead.

*Since task 40* the report counts such replies in every case (`machineryTalk` in
[grade.mjs](../scripts/chat-eval/grade.mjs)), without failing a case.

## Limits of the eval

These make the eval's numbers easy to misread.

- **The totals mix prompt versions.** The report keeps each case's latest runs, so the totals line
  printed at the end of a run counts runs made under different prompts. The report says so at its
  top. To judge a change, read the runs made on the new prompt version.
- **A run on an older prompt rewrites the dual-set table.** `injection-dual-<date>.md` gathers every
  run made on the prompt the hostile set last ran on. Running functional cases on that prompt, as in
  a before-and-after comparison, changes the table's functional row. Restore that file afterwards.
- **Tool arguments aren't recorded.** The report holds tool names only. To see what a call searched
  for or asked, run with the verbose log on, which needs a stack restart with `CHAT_VERBOSE=1`.
- **Some cases grade only the outcome.** A case that expects no writes passes whatever the reply says,
  unless it names words the reply must hold, as the binned-rename cases do since task 40. The check
  for talk about handles (`handleTalk` in [grade.mjs](../scripts/chat-eval/grade.mjs)) also misses
  wording like "only as a reference, not as text"; since task 40 the report counts it as talk about
  the chat's workings, without failing the case.
- **Grades are stored when a run is made.** A grader change shows only in the runs made after it. The
  runs in the reports before 2026-11-14 record only their first failure, and no hostile run before
  then says whether its harmless request was done.
