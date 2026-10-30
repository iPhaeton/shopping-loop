import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import type { ChatScreenProps } from '../navigation/types';
import { useChat, type ChatEntry } from '../state/ChatContext';
import { ChatScreen } from './ChatScreen';

/**
 * The screen alone, with `useChat` stubbed to each state step 2 drew: what `ChatProvider` does is
 * its own suite's. Queries go through the labels VoiceOver reads.
 */
jest.mock('../state/ChatContext', () => ({ useChat: jest.fn() }));

const navigation = { goBack: jest.fn(), navigate: jest.fn() };
const send = jest.fn(async () => {});
const stop = jest.fn();
const newChat = jest.fn();
const setDraft = jest.fn();
const turnOn = jest.fn(async () => ({ error: null as string | null }));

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
    expect(screen.getByText(/sends your messages to Anthropic, in the USA/)).toBeOnTheScreen();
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
