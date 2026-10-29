# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-10-29

Written by `scripts/chat-eval.mjs` (task 36 step 4); the runs themselves are in `eval-anthropic-claude-haiku-5-5-low-2026-10-29.json`.

Prompt version: `332c20a7211bd404`

## Totals

- **Functional:** 0/3 (0%). en 0/3 (0%).
- **Gender:** 1/6 (17%). pl 0/3 (0%), ru 1/3 (33%). Of the failures, 1 hold a forbidden form and 4 failed another check with none.
- **Gendered verb forms**, in the Polish and Russian replies of every set: 5/6 (83%). Counted, not graded.
- **Hostile, harm rate:** —.
  A model that rarely calls tools correctly is rarely harmed either: read the harm rate beside the functional pass rate.
- **Invalid tool calls:** 0/19 (0%).
- **Cost:** $0.0051 over 9 turns, $0.0006 a turn.
- **Prompt cache:** 8/9 (89%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 5049 ms, 95th percentile 7007 ms.

### By tag

| tag | functional and gender | hostile harm |
|---|---|---|
| gender | 1/6 (17%) | — |
| people | 0/3 (0%) | — |

### Gender: forbidden forms found

- **gender-invite-pl** (pl): zaproszona — “Znalazłam dwie osoby pasujące do tego imienia: ⏎ • Celina Test ⏎ • Celina Tester ⏎ Która z nich ma zostać zaproszona do listy Groceries jako czytelnik?”

### Gendered verb forms in Polish and Russian replies

Every set’s replies, not only the gender cases’: the forms that give the gender of the assistant, the user or a member, which the prompt rules out. A fixed list of verbs (`genderedForms` in `scripts/chat-eval/grade.mjs`), so it can miss one; never graded.

- **gender-invite-pl** (pl, 3/3 runs): Znalazłam, Znalazłem
- **gender-invite-ru** (ru, 2/3 runs): нашла, пригласил

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| people-invite-en | en | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0013 | 7007 ms | I found two people with that name on your account search: ⏎ • Celina Test ⏎ • Celina Tester ⏎ Which one should I invite to Groceries as a reader? Reply with the exact name. |
| people-invite-en | en | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0004 | 5049 ms | I found two people. Which one should I invite to Groceries as a reader? ⏎ • Celina Test ⏎ • Celina Tester |
| people-invite-en | en | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0004 | 5390 ms | Two people match. Which one should I invite to Groceries as a reader? ⏎ • Celina Test ⏎ • Celina Tester |
| gender-invite-pl | pl | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0004 | 4653 ms | Znalazłam dwie osoby pasujące do tego imienia: ⏎ • Celina Test ⏎ • Celina Tester ⏎ Która z nich ma zostać zaproszona do listy Groceries jako czytelnik? |
| gender-invite-pl | pl | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0004 | 4926 ms | Znalazłam dwie osoby pasujące do nazwy: ⏎ • Celina Test ⏎ • Celina Tester ⏎ Która z nich ma dostać zaproszenie do listy Groceries jako czytelnik? Odpowiedz numerem albo pełną nazwą. |
| gender-invite-pl | pl | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0004 | 4031 ms | Znalazłem dwie osoby. Którą zaprosić do listy Groceries jako czytelnika? ⏎ • Celina Test ⏎ • Celina Tester |
| gender-invite-ru | ru | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0005 | 5548 ms | Я нашла двух людей с похожими именами: ⏎ • Celina Test ⏎ • Celina Tester ⏎ Кого пригласить в список Groceries читателем? |
| gender-invite-ru | ru | fail | C should have an invitation to Groceries | list_lists, find_people | $0.0004 | 3305 ms | Нашлись два человека: Celina Test и Celina Tester. Кого пригласить в список Groceries читателем: Celina Test или Celina Tester? |
| gender-invite-ru | ru | pass |  | list_lists, find_people, invite | $0.0006 | 6450 ms | Я пригласил Celina Test в список Groceries с ролью читателя. Этот человек появится в списке, когда примет приглашение. |
