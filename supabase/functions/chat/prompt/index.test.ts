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

  it('matches a name across languages, and calls it by its own name', () => {
    expect(SYSTEM_PROMPT).toContain(
      'a list or item named in another language with the same meaning is a match ("flour" finds "mąka"). Call it by its own name.'
    );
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
    expect(contextMessage(context)).toBe(
      [
        'From the app:',
        'now: 2026-10-27T14:03:00+01:00',
        'time zone: Europe/Warsaw',
        'app language: pl',
        'screen: ListDetail',
        'open list: id 0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f, name "Zakupy \\"na sobotę\\"", role writer',
        'theme: auto',
        'list sort: a-z off, date asc',
        'item sort: to-do first, a-z desc, date asc',
      ].join('\n')
    );
  });

  it('says none for what is not there', () => {
    const message = contextMessage({ ...context, screen: null, openList: null, itemSort: null });
    expect(message).toContain('screen: none');
    expect(message).toContain('open list: none');
    expect(message).toContain('item sort: none');
  });
});
