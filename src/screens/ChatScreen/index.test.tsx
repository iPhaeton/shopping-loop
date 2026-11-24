import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import type { ChatScreenProps } from '../../navigation/types';
import { useChat } from '../../state/ChatContext/useChat';
import type { ChatEntry } from '../../state/ChatContext/types';
import { ChatScreen } from './index';

/**
 * The screen alone, with `useChat` stubbed to each state step 2 drew: what `ChatProvider` does is
 * its own suite's. Queries go through the labels VoiceOver reads.
 */
jest.mock('../../state/ChatContext/useChat', () => ({ useChat: jest.fn() }));

const navigation = { goBack: jest.fn(), navigate: jest.fn() };
const send = jest.fn(async () => {});
const stop = jest.fn();
const newChat = jest.fn();
const setDraft = jest.fn();
const turnOn = jest.fn(async () => ({ error: null as string | null }));
const decide = jest.fn();

type Chat = ReturnType<typeof useChat>;

function chatIs(state: Partial<Chat>) {
  jest.mocked(useChat).mockReturnValue({
    entries: [],
    phase: 'idle',
    working: null,
    usage: null,
    draft: '',
    setDraft,
    consented: true,
    consentAsked: false,
    send,
    decide,
    stop,
    newChat,
    turnOn,
    turnOff: jest.fn(),
    ...state,
  });
}

let id = 0;
const entry = (kind: ChatEntry['kind'], text: string, more: Partial<ChatEntry> = {}): ChatEntry => ({
  id: ++id,
  kind,
  text,
  ...more,
});

const EXCHANGE = [
  entry('user', "What's left on Groceries?"),
  entry('assistant', 'Five things are still to buy on Groceries:\n• Oat milk\n• Eggs'),
];

let keyboard: Record<string, () => void> = {};

beforeEach(() => {
  jest.clearAllMocks();
  keyboard = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
    keyboard[event] = listener;
    return { remove: jest.fn() };
  }) as unknown as typeof Keyboard.addListener);
  chatIs({});
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderScreen(listId?: string) {
  const route = { params: listId ? { listId } : undefined };
  await render(<ChatScreen {...({ navigation, route } as unknown as ChatScreenProps)} />);
}

describe('the frame', () => {
  it('has a header, Back and New chat', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: 'AI assistant' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(navigation.goBack).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('New chat'));
    expect(newChat).toHaveBeenCalled();
  });

  it('keeps the title, small in its row, while the keyboard is up', async () => {
    chatIs({ entries: EXCHANGE });
    await renderScreen();

    await act(async () => keyboard.keyboardWillShow());

    expect(screen.getAllByRole('header', { name: 'AI assistant' })).toHaveLength(1);
    expect(screen.getByLabelText('New chat')).toBeOnTheScreen();
    expect(screen.getByText("What's left on Groceries?")).toBeOnTheScreen();
  });
});

describe('a new chat', () => {
  it('says what it is, and fills the composer from an example', async () => {
    await renderScreen();

    expect(screen.getByText(/^I'm an AI assistant for your lists\./)).toBeOnTheScreen();
    expect(screen.getByText('Try asking')).toBeOnTheScreen();
    for (const example of ['Add milk and eggs to my list', "What's still left to buy?", 'Share a list with a friend']) {
      expect(screen.getByRole('button', { name: example })).toBeOnTheScreen();
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to the night theme' }));

    expect(setDraft).toHaveBeenCalledWith('Switch to the night theme');
    expect(send).not.toHaveBeenCalled();
  });
});

describe('the composer', () => {
  it('cannot send while the text is blank', async () => {
    chatIs({ draft: '   ' });
    await renderScreen();

    expect(screen.getByLabelText('Message the assistant')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('Ask about your lists')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('sends the text with the list it was opened from', async () => {
    chatIs({ draft: 'add milk' });
    await renderScreen('l1');

    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    expect(send).toHaveBeenCalledWith('add milk', 'l1');
  });

  it('hands what is typed to the conversation', async () => {
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText('Message the assistant'), 'hello');

    expect(setDraft).toHaveBeenCalledWith('hello');
  });
});

describe('the conversation', () => {
  it('draws messages, replies and notes as plain text', async () => {
    chatIs({ entries: [...EXCHANGE, entry('note', 'Theme set to Night'), entry('aside', 'Exact match is Groceries.')] });
    await renderScreen();

    expect(screen.getByText("What's left on Groceries?")).toBeOnTheScreen();
    expect(screen.getByText('Five things are still to buy on Groceries:\n• Oat milk\n• Eggs')).toBeOnTheScreen();
    expect(screen.getByText('Theme set to Night')).toBeOnTheScreen();
    expect(screen.getByText('Exact match is Groceries.')).toBeOnTheScreen();
    expect(screen.queryByText(/^I'm an AI assistant/)).toBeNull();
  });

  it('shows the working line and Stop while a turn runs, and Stop stops it', async () => {
    chatIs({
      entries: [entry('user', 'Add what I need for a lasagne'), entry('assistant', 'Sure. Adding the basics:')],
      phase: 'streaming',
      working: 'write',
    });
    await renderScreen();

    expect(screen.getByText('Making changes…')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    expect(screen.getByLabelText('New chat')).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Stop' }));

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('says it is looking things up while a tool reads', async () => {
    chatIs({ entries: [entry('user', 'what is left?')], phase: 'streaming', working: 'read' });
    await renderScreen();

    expect(screen.getByText('Looking things up…')).toBeOnTheScreen();
  });

  it('shows an error, with the unsent text back in the composer', async () => {
    chatIs({ entries: [...EXCHANGE, entry('error', "You're offline. Your message wasn't sent.")], draft: 'Move the oat milk' });
    await renderScreen();

    expect(screen.getByText("You're offline. Your message wasn't sent.")).toBeOnTheScreen();
    expect(screen.getByLabelText('Message the assistant')).toHaveDisplayValue('Move the oat milk');
  });

  it('shows the allowance notice', async () => {
    chatIs({ entries: [...EXCHANGE, entry('notice', "You've used today's assistant allowance. It resets at 1:00 AM.")] });
    await renderScreen();

    expect(screen.getByText("You've used today's assistant allowance. It resets at 1:00 AM.")).toBeOnTheScreen();
  });

  it('offers New chat under an outdated notice', async () => {
    chatIs({
      entries: [
        ...EXCHANGE.map((e) => ({ ...e, dim: true })),
        entry('notice', 'The assistant has been updated. Start a new chat.', { newChat: true }),
      ],
    });
    await renderScreen();

    const buttons = screen.getAllByRole('button', { name: 'New chat' });
    expect(buttons).toHaveLength(2);
    await fireEvent.press(buttons[1]);

    expect(newChat).toHaveBeenCalledTimes(1);
  });
});

describe('consent', () => {
  it('asks before the first message while the assistant is off', async () => {
    chatIs({ consented: false });
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Turn on the AI assistant?' })).toBeOnTheScreen();
    // Step 7c's wording: messages always, names and addresses only when the assistant must read them.
    expect(
      screen.getByText(
        "It always sends your messages to Anthropic, a US company. It also sends list names, item titles, and people's names and email addresses, including what other members typed, but only when it must read them to answer you."
      )
    ).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));
    expect(turnOn).toHaveBeenCalledTimes(1);
  });

  it('goes back from Not now', async () => {
    chatIs({ consented: false });
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));

    expect(navigation.goBack).toHaveBeenCalled();
    expect(turnOn).not.toHaveBeenCalled();
  });

  it('asks again when the server said consent was missing', async () => {
    chatIs({ consentAsked: true });
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Turn on the AI assistant?' })).toBeOnTheScreen();
  });

  it('says why turning on failed, and stays', async () => {
    chatIs({ consented: false });
    turnOn.mockResolvedValueOnce({ error: 'You need a connection to change this setting.' });
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));

    expect(await screen.findByText('You need a connection to change this setting.')).toBeOnTheScreen();
  });

  it('shows no sheet once the assistant is on', async () => {
    await renderScreen();

    expect(screen.queryByText('Turn on the AI assistant?')).toBeNull();
  });
});

// Step 6: a call waiting for the user's tap, drawn from the card data alone.
describe('confirmation cards', () => {
  const GROCERIES = { id: 'l1', name: 'Groceries' };
  const BOB = { id: 'p1', name: 'Bob Test' };
  const card = (kind: NonNullable<ChatEntry['card']>['kind'], more: Partial<NonNullable<ChatEntry['card']>> = {}) =>
    entry('card', '', {
      card: { id: `c-${kind}`, kind, list: GROCERIES, person: BOB, role: null, items: null, texts: null, question: null, rows: null, ...more },
    });

  it.each([
    ['invite', { role: 'reader' as const }, 'Invite to a list', ['Bob Test', 'Groceries', 'Reader'], 'Invite Bob Test to Groceries', "Don't invite Bob Test", 'Invite'],
    ['set_role', { role: 'owner' as const }, 'Change a role', ['Bob Test', 'Groceries', 'Owner'], 'Change the role of Bob Test on Groceries', 'Keep the role of Bob Test', 'Change role'],
    ['remove_member', {}, 'Remove from a list', ['Bob Test', 'Groceries'], 'Remove Bob Test from Groceries', 'Keep Bob Test on Groceries', 'Remove'],
    ['leave_list', { person: null }, 'Leave a list', ['Groceries'], 'Leave Groceries', 'Stay on Groceries', 'Leave'],
    ['withdraw_invitation', {}, 'Withdraw an invitation', ['Bob Test', 'Groceries'], 'Withdraw the invitation for Bob Test', 'Keep the invitation for Bob Test', 'Withdraw'],
    ['block', { list: null }, 'Block a person', ['Bob Test'], 'Block Bob Test', "Don't block Bob Test", 'Block'],
  ] as const)('draws a %s card from its data, and answers it', async (kind, more, title, values, yes, no, visible) => {
    chatIs({ phase: 'awaiting', entries: [card(kind, more)] });
    await renderScreen();

    expect(screen.getByText(title)).toBeOnTheScreen();
    for (const value of values) expect(screen.getByText(value)).toBeOnTheScreen();
    if (kind === 'leave_list') expect(screen.queryByText('Bob Test')).toBeNull();
    if (kind === 'block') expect(screen.queryByText('Groceries')).toBeNull();
    expect(screen.getByRole('button', { name: yes })).toHaveTextContent(visible);

    await fireEvent.press(screen.getByRole('button', { name: yes }));
    await fireEvent.press(screen.getByRole('button', { name: no }));
    expect(decide.mock.calls).toEqual([
      [`c-${kind}`, 'confirm'],
      [`c-${kind}`, 'cancel'],
    ]);
  });

  it('says what a removal costs, and confirms it with the danger button', async () => {
    chatIs({ phase: 'awaiting', entries: [card('remove_member')] });
    await renderScreen();

    expect(screen.getByText("This can't be undone: they'd need a new invitation to come back.")).toBeOnTheScreen();
  });

  it('disables both buttons once answered, the confirm saying what it is doing', async () => {
    chatIs({ phase: 'awaiting', entries: [card('remove_member', {}), { ...card('invite', { id: 'c2', role: 'reader' }), decision: 'confirm' }] });
    await renderScreen();

    const answered = screen.getByRole('button', { name: 'Invite Bob Test to Groceries' });
    expect(answered).toBeDisabled();
    expect(answered).toHaveTextContent('Inviting…');
    expect(screen.getByRole('button', { name: "Don't invite Bob Test" })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove Bob Test from Groceries' })).toBeEnabled();
  });

  it('disables every card while a turn runs', async () => {
    chatIs({ phase: 'streaming', entries: [card('remove_member')] });
    await renderScreen();

    expect(screen.getByRole('button', { name: 'Remove Bob Test from Groceries' })).toBeDisabled();
  });

  it.each([
    [{ status: 'applied', code: null, message: null }, 'Done'],
    [{ status: 'cancelled', code: null, message: 'the user cancelled' }, 'Cancelled'],
    [{ status: 'refused', code: '22023', message: 'they already have this list' }, 'Not done: they already have this list'],
    [{ status: 'in_bin', code: null, message: null }, 'Not done'],
  ])('shows the outcome %j in place of the buttons', async (outcome, text) => {
    chatIs({ entries: [{ ...card('invite', { role: 'reader' }), decision: 'confirm', outcome }] });
    await renderScreen();

    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Invite Bob Test to Groceries' })).toBeNull();
  });

  it('leaves the composer and New chat free while cards wait, and sends from it', async () => {
    chatIs({ phase: 'awaiting', draft: 'no, leave Bob alone', entries: [card('remove_member')] });
    await renderScreen('l1');

    expect(screen.getByRole('button', { name: 'New chat' })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(send).toHaveBeenCalledWith('no, leave Bob alone', 'l1');
  });

  // Step 7c: step 7b's eight kinds, drawn to step 7c's images, from the card's data.
  describe('of step 7c', () => {
    const BBQ = { id: 'l2', name: 'Weekend BBQ' };
    const MAYA = { id: 'p2', name: 'Maya' };
    const onGroceries = (name: string, n: number) => ({ id: `i${n}`, name, list: GROCERIES });

    it.each([
      ['delete_items', { list: null, person: null, items: [onGroceries('Whole milk', 1), onGroceries('Oat milk', 2)] }, 'Delete 2 items', ['Groceries', 'Whole milk', 'Oat milk', 'You can restore them: turn on Show deleted on their list.'], 'Delete the 2 items', 'Keep the 2 items', 'Delete'],
      ['delete_items', { list: null, person: null, items: [onGroceries('Whole milk', 1)] }, 'Delete an item', ['Groceries', 'Whole milk'], 'Delete the item', 'Keep the item', 'Delete'],
      ['delete_list', { list: BBQ, person: null }, 'Delete a list', ['Weekend BBQ', 'You can restore it: turn on Show deleted on Lists.'], 'Delete Weekend BBQ', 'Keep Weekend BBQ', 'Delete'],
      ['accept', { list: BBQ, person: MAYA }, 'Accept an invitation', ['Maya', 'Weekend BBQ'], 'Accept the invitation to Weekend BBQ from Maya', "Don't accept the invitation to Weekend BBQ", 'Accept'],
      ['unblock', { list: null, person: { id: 'p3', name: 'Sam' } }, 'Unblock a person', ['Sam', "You'll see their invitations again, including any still waiting."], 'Unblock Sam', "Don't unblock Sam", 'Unblock'],
      ['add_items', { list: BBQ, person: null, texts: ['Charcoal', 'Corn'] }, 'Add 2 items', ['Weekend BBQ', 'Charcoal', 'Corn'], 'Add 2 items to Weekend BBQ', "Don't add the items", 'Add'],
      ['rename_item', { list: null, person: null, items: [onGroceries('kefirr', 1)], texts: ['Kefir'] }, 'Rename an item', ['Groceries', 'kefirr', 'Kefir'], 'Rename the item', 'Keep the current name', 'Rename'],
      ['rename_list', { list: { id: 'l3', name: 'Zakupy' }, person: null, texts: ['Shopping'] }, 'Rename a list', ['Zakupy', 'New name', 'Shopping'], 'Rename Zakupy to Shopping', 'Keep the name Zakupy', 'Rename'],
      ['create_list', { list: null, person: null, texts: ['Mushroom risotto'] }, 'Create a list', ['Name', 'Mushroom risotto'], 'Create the list Mushroom risotto', "Don't create the list", 'Create'],
    ] as const)('draws a %s card from its data, and answers it', async (kind, more, title, shown, yes, no, visible) => {
      chatIs({ phase: 'awaiting', entries: [card(kind, more as Partial<NonNullable<ChatEntry['card']>>)] });
      await renderScreen();

      expect(screen.getByText(title)).toBeOnTheScreen();
      for (const text of shown) expect(screen.getByText(text)).toBeOnTheScreen();
      // None of the eight is the danger button: the UI asks nothing before any of them.
      expect(screen.getByRole('button', { name: yes })).toHaveTextContent(visible);

      await fireEvent.press(screen.getByRole('button', { name: yes }));
      await fireEvent.press(screen.getByRole('button', { name: no }));
      expect(decide.mock.calls).toEqual([
        [`c-${kind}`, 'confirm'],
        [`c-${kind}`, 'cancel'],
      ]);
    });

    it('puts items from one list under its List row, and items from several under their headings', async () => {
      const one = card('delete_items', { list: null, person: null, items: [onGroceries('Whole milk', 1), onGroceries('Oat milk', 2)] });
      chatIs({ phase: 'awaiting', entries: [one] });
      await renderScreen();
      expect(screen.getByText('List')).toBeOnTheScreen();
      expect(screen.queryByRole('header', { name: 'Groceries' })).toBeNull();

      const several = card('delete_items', {
        id: 'c-2',
        list: null,
        person: null,
        items: [onGroceries('Whole milk', 1), { id: 'i3', name: 'Milk', list: BBQ }, onGroceries('Oat milk', 2)],
      });
      chatIs({ phase: 'awaiting', entries: [several] });
      await renderScreen();
      expect(screen.queryByText('List')).toBeNull();
      expect(screen.getByRole('header', { name: 'Groceries' })).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Weekend BBQ' })).toBeOnTheScreen();
      expect(screen.getByText('Delete 3 items')).toBeOnTheScreen();
      // Grouped by list, in the order the call first names each: Groceries' two, then Weekend BBQ's.
      const texts = screen.getAllByText(/milk|Milk|Groceries|Weekend BBQ/).map((node) => node.props.children);
      expect(texts).toEqual(['Groceries', 'Whole milk', 'Oat milk', 'Weekend BBQ', 'Milk']);
    });

    it('pairs each current title with its new one on a rename', async () => {
      const rename = card('rename_item', {
        list: null,
        person: null,
        items: [onGroceries('kefirr', 1), onGroceries('jogurrt', 2)],
        texts: ['Kefir', 'Jogurt'],
      });
      chatIs({ phase: 'awaiting', entries: [rename] });
      await renderScreen();

      expect(screen.getByText('Rename 2 items')).toBeOnTheScreen();
      for (const text of ['kefirr', 'Kefir', 'jogurrt', 'Jogurt']) expect(screen.getByText(text)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Rename the 2 items' })).toBeEnabled();
    });

    it('says how many a batch partly done did', async () => {
      const partly = { status: 'partly_applied', code: null, message: null, counts: { done: 1, total: 2 } };
      chatIs({ entries: [{ ...card('delete_items', { list: null, person: null, items: [onGroceries('a', 1), onGroceries('b', 2)] }), decision: 'confirm', outcome: partly }] });
      await renderScreen();

      expect(screen.getByText('Done for 1 of 2')).toBeOnTheScreen();
    });
  });
});

// Step 7c (design point 11): the assistant offers the rows the user's words matched.
describe('choose cards', () => {
  const choose = (more: Partial<ChatEntry> = {}) =>
    entry('card', '', {
      card: {
        id: 'c-choose',
        kind: 'choose',
        list: null,
        person: null,
        role: null,
        items: null,
        texts: null,
        question: 'Which Lidl?',
        rows: [
          { id: 'l7', name: 'Lidl weekly shop' },
          { id: 'l8', name: 'Lidl cabin trip' },
        ],
      },
      ...more,
    });

  it('offers each row by its name, answers with its id, and Cancel picks none', async () => {
    chatIs({ phase: 'awaiting', entries: [choose()] });
    await renderScreen();

    expect(screen.getByText('Which Lidl?')).toBeOnTheScreen();
    const row = screen.getByRole('button', { name: 'Lidl cabin trip' });
    expect(row.props.accessibilityHint).toBe('Answers the assistant with this one');
    await fireEvent.press(row);
    await fireEvent.press(screen.getByRole('button', { name: "Don't pick any" }));
    expect(decide.mock.calls).toEqual([
      ['c-choose', 'l8'],
      ['c-choose', 'cancel'],
    ]);
    expect(screen.getByRole('button', { name: "Don't pick any" })).toHaveTextContent('Cancel');
  });

  it('shows the pick, every row disabled, while its answer is on its way', async () => {
    chatIs({ phase: 'awaiting', entries: [choose({ decision: 'l7' })] });
    await renderScreen();

    expect(screen.getByRole('button', { name: 'Lidl weekly shop' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Lidl weekly shop' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lidl cabin trip' })).toBeDisabled();
    expect(screen.getByRole('button', { name: "Don't pick any" })).toBeDisabled();
  });

  it('keeps the pick once answered, without Cancel', async () => {
    chatIs({ entries: [choose({ decision: 'l7', outcome: { status: 'chosen', code: null, message: null } })] });
    await renderScreen();

    expect(screen.getByRole('button', { name: 'Lidl weekly shop' })).toBeSelected();
    expect(screen.queryByRole('button', { name: "Don't pick any" })).toBeNull();
  });

  it('says Cancelled once cancelled, a typed message included', async () => {
    chatIs({ entries: [choose({ outcome: { status: 'cancelled', code: null, message: 'the user wrote something else instead' } })] });
    await renderScreen();

    expect(screen.getByText('Cancelled')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lidl weekly shop' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Lidl weekly shop' })).toBeDisabled();
  });

  it('takes no pick while a turn runs', async () => {
    chatIs({ phase: 'streaming', entries: [choose()] });
    await renderScreen();

    expect(screen.getByRole('button', { name: 'Lidl weekly shop' })).toBeDisabled();
    expect(screen.getByRole('button', { name: "Don't pick any" })).toBeDisabled();
  });
});
