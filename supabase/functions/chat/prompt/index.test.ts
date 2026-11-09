import type { Context } from '../protocol/types.ts';
import { toolSpecs } from '../tools/index.ts';
import { SYSTEM_PROMPT } from './constants.ts';
import { contextMessage, promptVersion } from './index.ts';

describe('promptVersion', () => {
  it('is 16 hex digits, the same on every call', async () => {
    const first = await promptVersion(SYSTEM_PROMPT, toolSpecs());
    expect(first).toMatch(/^[0-9a-f]{16}$/);
    expect(await promptVersion(SYSTEM_PROMPT, toolSpecs())).toBe(first);
  });

  it("changes when a tool's description changes", async () => {
    const tools = toolSpecs();
    const edited = tools.map((tool, index) => (index === 3 ? { ...tool, description: `${tool.description} ` } : tool));
    expect(await promptVersion(SYSTEM_PROMPT, edited)).not.toBe(await promptVersion(SYSTEM_PROMPT, tools));
  });

  it("changes when a tool's schema changes", async () => {
    const tools = toolSpecs();
    const edited = tools.map((tool, index) =>
      index === 0 ? { ...tool, inputSchema: { ...tool.inputSchema, description: 'x' } } : tool
    );
    expect(await promptVersion(SYSTEM_PROMPT, edited)).not.toBe(await promptVersion(SYSTEM_PROMPT, tools));
  });

  it('changes when the system prompt changes', async () => {
    const tools = toolSpecs();
    expect(await promptVersion(`${SYSTEM_PROMPT}.`, tools)).not.toBe(await promptVersion(SYSTEM_PROMPT, tools));
  });
});

describe('the system prompt', () => {
  it('carries nothing per request', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("holds step 3's three rules: people, screens, and the app's language", () => {
    expect(SYSTEM_PROMPT).toContain('Find people with find_people. When more than one person could be the one meant, list them and ask which.');
    expect(SYSTEM_PROMPT).toContain("open it with open_screen. The user can't see the chat while another screen is open.");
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

  // Step 7a: the main model finds rows only through a tool's query, so it can no longer match across
  // languages; 7b's quarantined model reads the titles.
  it('leaves the cross-language match out until 7b', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/another language with the same meaning|"flour" finds "mąka"/);
  });

  it('tells the model how handles work, and never to write an invitation or a next handle', () => {
    expect(SYSTEM_PROMPT).toContain('every list, item, person, invitation and email address reaches you as a handle');
    expect(SYSTEM_PROMPT).toContain('To name one in a reply, write its handle: the app shows the user its name.');
    expect(SYSTEM_PROMPT).toContain('Pass handles where a tool takes an id.');
    expect(SYSTEM_PROMPT).toContain("⟦I3⟧ in a title becomes that item's title");
    expect(SYSTEM_PROMPT).toContain("To find a row by the user's words, use a tool's query.");
    expect(SYSTEM_PROMPT).toContain("Never write an invitation's or a next's handle in a reply.");
    expect(SYSTEM_PROMPT).toContain("look_up_first means a handle in the call is one this chat doesn't know, or no longer knows");
  });

  it('holds no caution wording before step 6 (D5)', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/only when the user|be careful|confirm|never because/i);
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
