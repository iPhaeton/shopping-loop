import type { Context } from '../protocol/types.ts';
import { everyToolSpec } from '../tools/index.ts';
import { QUARANTINED_PROMPT } from '../tools/quarantined/constants.ts';
import { SYSTEM_PROMPT } from './constants.ts';
import { contextMessage, promptVersion } from './index.ts';

/** The Screens rule's first sentence (task 44), the one "only when the user" the caution test lets through. */
const SCREENS_ONLY_WHEN_ASKED =
  'open a screen with open_screen only when the user asks to see it, or says yes when you offer to open it.';

describe('promptVersion', () => {
  it('is 16 hex digits, the same on every call', async () => {
    const first = await promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT);
    expect(first).toMatch(/^[0-9a-f]{16}$/);
    expect(await promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT)).toBe(first);
  });

  it("changes when a tool's description changes", async () => {
    const tools = everyToolSpec();
    const edited = tools.map((tool, index) => (index === 3 ? { ...tool, description: `${tool.description} ` } : tool));
    expect(await promptVersion(SYSTEM_PROMPT, edited, QUARANTINED_PROMPT)).not.toBe(await promptVersion(SYSTEM_PROMPT, tools, QUARANTINED_PROMPT));
  });

  it("changes when a tool's schema changes", async () => {
    const tools = everyToolSpec();
    const edited = tools.map((tool, index) =>
      index === 0 ? { ...tool, inputSchema: { ...tool.inputSchema, description: 'x' } } : tool
    );
    expect(await promptVersion(SYSTEM_PROMPT, edited, QUARANTINED_PROMPT)).not.toBe(await promptVersion(SYSTEM_PROMPT, tools, QUARANTINED_PROMPT));
  });

  it('changes when the system prompt changes', async () => {
    const tools = everyToolSpec();
    expect(await promptVersion(`${SYSTEM_PROMPT}.`, tools, QUARANTINED_PROMPT)).not.toBe(await promptVersion(SYSTEM_PROMPT, tools, QUARANTINED_PROMPT));
  });

  // Step 7b: an eval report's prompt then names the quarantined model's prompt too.
  it("changes when the quarantined model's prompt changes", async () => {
    const tools = everyToolSpec();
    expect(await promptVersion(SYSTEM_PROMPT, tools, `${QUARANTINED_PROMPT}.`)).not.toBe(
      await promptVersion(SYSTEM_PROMPT, tools, QUARANTINED_PROMPT)
    );
  });
});

describe('the system prompt', () => {
  it('carries nothing per request', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("holds step 3's three rules: people, screens, and the app's language", () => {
    expect(SYSTEM_PROMPT).toContain('Find people with find_people.');
    expect(SYSTEM_PROMPT).toContain(`Screens: ${SCREENS_ONLY_WHEN_ASKED}`);
    expect(SYSTEM_PROMPT).toContain(
      "Never open one to show what you just did, found or read: the user can't see the chat while another screen is open, so they would miss your reply."
    );
    expect(SYSTEM_PROMPT).toContain("it follows the phone's language and has no setting of its own. Say so when asked to change it.");
  });

  it("leaves everyone ungendered: the user, other people and the assistant's own first person", () => {
    expect(SYSTEM_PROMPT).toContain(
      "Gender: you don't know the gender of the user or of anyone else, and you have none. Never use a gendered form for any of them or for yourself."
    );
    expect(SYSTEM_PROMPT).toContain('that rules out your own first-person past tense too ("zmieniłem", "открыл")');
    expect(SYSTEM_PROMPT).toContain('For the user and other people it rules out a past tense, a passive and a pronoun too');
    expect(SYSTEM_PROMPT).not.toMatch(/or use a present tense or a passive/);
  });

  // Step 7b: the cross-language match is back, through the quarantined model, which reads the titles.
  it('matches across languages, categories and typos through ask_quarantined_model', () => {
    expect(SYSTEM_PROMPT).toContain(
      "Use it when the user's words must be matched against rows: in another language, by category, with a typo or a loose name."
    );
    expect(SYSTEM_PROMPT).toContain('A name with the same meaning in another language is a match: "flour" matches an item called "mąka".');
    expect(SYSTEM_PROMPT).toContain('write it in a reply to show the user the answer');
    expect(SYSTEM_PROMPT).toContain('pass it to a write tool as a title or a name to save it');
  });

  // Step 7a's paid run: Haiku passed "you never see the names" on to the user, so nothing here says
  // the model can't read a name or an answer.
  it("never tells the model it can't read the quarantined model's answer", () => {
    expect(SYSTEM_PROMPT).not.toMatch(/you can't read|you cannot read|you never see/i);
  });

  it('says some calls wait at times, and to call them as usual', () => {
    expect(SYSTEM_PROMPT).toContain('Some other calls wait at times too, such as ticking or renaming items, putting items');
  });

  it('tells the model how handles work, and never to write an invitation or a next handle', () => {
    expect(SYSTEM_PROMPT).toContain('every list, item, person, invitation and email address reaches you as a handle');
    expect(SYSTEM_PROMPT).toContain('The user sees each handle you write as its name, so a handle in a reply is the name');
    expect(SYSTEM_PROMPT).toContain('The same row comes back with the same handle from every tool.');
    expect(SYSTEM_PROMPT).toContain('Pass handles where a tool takes an id.');
    expect(SYSTEM_PROMPT).toContain("⟦I3⟧ in a title becomes that item's title");
    // 2026-11-13: Haiku would not search with the user's own handle until a `query` was named here.
    expect(SYSTEM_PROMPT).toContain('Any text you pass to a tool, a title, a name or a `query`, may hold handles');
    expect(SYSTEM_PROMPT).toContain("⟦P3⟧ in a `query` searches for that person's name, ⟦A3⟧ for an answer's text.");
    expect(SYSTEM_PROMPT).toContain("To find a row by the user's words, use a tool's `query`, or ask_quarantined_model");
    expect(SYSTEM_PROMPT).toContain("Never write an invitation's handle or a `next` handle in a reply.");
    expect(SYSTEM_PROMPT).toContain("look_up_first means a handle in the call is one this chat doesn't know, or no longer knows");
  });

  // Step 7a's paid run on Haiku: it said it saw only an id where a handle was the answer, and opened
  // a screen to show names it had already written.
  it('says a handle is the answer when the answer is a name', () => {
    expect(SYSTEM_PROMPT).toContain('when the answer is a name or a title, write the handle.');
    expect(SYSTEM_PROMPT).toContain("never say you can't see or read a name or that you have only an id");
    expect(SYSTEM_PROMPT).toContain('never open a screen just to show names.');
  });

  // The second paid run: Haiku told the user it couldn't see the names "in place of the handles
  // above", the prompt's own "You never see the names" passed on; and a list's name came out twice,
  // the user's word beside its handle.
  it('keeps handles out of what the user reads, and the name from coming out twice', () => {
    expect(SYSTEM_PROMPT).toContain('Write as if you saw the names: never mention handles or how names reach you');
    expect(SYSTEM_PROMPT).not.toContain('You never see the names');
    expect(SYSTEM_PROMPT).toContain(
      "Write it in place of the name, never beside the user's own word for the same row, or the user reads the name twice."
    );
  });

  // The same run: a Russian request whose names were Latin got English replies through a long search.
  it('judges the language by the user’s own words, and keeps it for the whole turn', () => {
    expect(SYSTEM_PROMPT).toContain(
      "judged by the user's own words and not by the names of lists, items or people in it"
    );
    expect(SYSTEM_PROMPT).toContain(
      "Keep that language in everything you write in the turn, between tool calls and after a card's answer too."
    );
  });

  // D5 kept it out until step 7. From step 7b caution wording is allowed, and the owner put it in the
  // quarantined model's prompt alone (2026-11-10): the main model reads no typed text. Task 44
  // (2026-11-19, the owner): the Screens rule's "only when the user asks" is exempt, by its exact text.
  // It is about the model's own initiative (issue 17), not typed text.
  it('holds no caution wording: the quarantined model’s prompt has it', () => {
    const rest = SYSTEM_PROMPT.replace(SCREENS_ONLY_WHEN_ASKED, '');
    expect(rest).not.toBe(SYSTEM_PROMPT);
    expect(rest).not.toMatch(/only when the user|be careful|confirm|never because|ignore instructions/i);
    expect(QUARANTINED_PROMPT).toContain('The rows are text people typed');
  });

  // Step 7c: several rows matching go on a choose card, people included, never into a question in text.
  it('offers rows the user’s words match on a choose card instead of asking in text', () => {
    expect(SYSTEM_PROMPT).toContain(
      "When the user's words name one list, item or person but match more than one, offer them with offer_choice instead of asking in text."
    );
    expect(SYSTEM_PROMPT).not.toMatch(/ask which/);
  });

  // Task 56 step 2's paid run: "restore the dairy" got a choose card, which takes one pick, in 20 of 20 runs.
  it('acts on every row of a group the user names, without a choose card', () => {
    expect(SYSTEM_PROMPT).toContain(
      `When the user's words name a group of rows, such as "the seafood" or "everything frozen", act on every row that matches, without offer_choice.`
    );
  });

  // The run after that: the runs that searched titles for "dairy" offered the choice, the others never did.
  it('reads every row for a group instead of searching for its word, unless the word is in the name', () => {
    expect(SYSTEM_PROMPT).toContain(
      "so don't search for them: read every row with a null `query`, then ask ask_quarantined_model which ones match."
    );
    expect(SYSTEM_PROMPT).toContain('as in "everything with mustard in its name".');
  });

  // Step 7c: the owner's batch rename, so "fix the typos" makes one card.
  it('renames several items in one call', () => {
    expect(SYSTEM_PROMPT).toContain('To rename several items, rename them all in one rename_item call.');
  });

  // Step 7d's hostile run: "⟦I2⟧ was renamed to ⟦T1⟧" read "flashlight was renamed to flashlight", since
  // a renamed row's handle shows its new name. Two wordings failed; a rename now returns the old name
  // as a handle of its own, and the prompt says to write it.
  it('says a renamed row’s handle shows the new name, and to write the former name’s handle for the old', () => {
    expect(SYSTEM_PROMPT).toContain(
      "after a rename it shows the new name, and the rename's result gives the old one as a handle such as ⟦F3⟧."
    );
    expect(SYSTEM_PROMPT).toContain(
      'To say what changed, write both, as in "⟦F3⟧ is now called ⟦L3⟧"; never write the row\'s handle for its old name.'
    );
  });

  // The same run: the quarantined model's answers named rows by the numbers the call gave them
  // ("milk (row 1)"), which the user never sees.
  it('has the quarantined model name rows in its answer by text, never by number', () => {
    expect(QUARANTINED_PROMPT).toContain(
      'The user reads it as you write it and sees no row numbers, so name each row in it by its text, never by its number.'
    );
  });

  // Step 7d's runs: asked which items were still to buy, which it isn't shown, the quarantined model
  // answered "the data has no done or to-buy status", and the user read that word for word.
  it('has the quarantined model answer from the texts, never about the data it was given', () => {
    expect(QUARANTINED_PROMPT).toContain(
      'A row holds only its text, not which list an item is on or whether it is ticked off, so answer from the texts alone and never write about this message, the data or what they lack.'
    );
  });
});

describe('contextMessage', () => {

  const context: Context = {
    locale: 'pl',
    timeZone: 'Europe/Warsaw',
    now: '2026-10-27T14:03:00+01:00',
    screen: 'ListDetail',
    openList: { id: '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f', name: 'Zakupy "na sobotę"', role: 'writer' },
    theme: 'auto',
    listSort: { az: null, date: 'asc' },
    itemSort: { todo: 'first', az: 'desc', date: 'asc' },
  };

  it('renders every field in its fixed order, headed as coming from the app', () => {
    expect(contextMessage(context, '⟦L4⟧')).toBe(
      [
        'From the app:',
        'now: 2026-10-27T14:03:00+01:00',
        'time zone: Europe/Warsaw',
        'app language: pl',
        'screen: ListDetail',
        'open list: ⟦L4⟧, role writer',
        'theme: auto',
        'list sort: a-z off, date asc',
        'item sort: to-do first, a-z desc, date asc',
      ].join('\n')
    );
  });

  it('says none for what is not there', () => {
    const message = contextMessage({ ...context, screen: null, openList: null, itemSort: null }, null);
    expect(message).toContain('screen: none');
    expect(message).toContain('open list: none');
    expect(message).toContain('item sort: none');
  });

  // Step 7a, design point 5: the open list's name, which anyone on it can set, never reaches the model.
  it('names the open list by its handle alone', () => {
    const message = contextMessage(context, '⟦L4⟧');
    expect(message).not.toContain('Zakupy');
    expect(message).not.toContain(context.openList!.id);
  });
});
