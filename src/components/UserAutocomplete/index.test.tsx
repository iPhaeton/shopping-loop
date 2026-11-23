import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { searchUsers } from '../../lib/membersApi';
import { UserAutocomplete } from './index';
import type { InviteTarget } from './types';

jest.mock('../../lib/membersApi', () => ({ searchUsers: jest.fn() }));

afterEach(() => {
  jest.useRealTimers();
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(searchUsers).mockResolvedValue({ users: [], error: null });
});

/**
 * Reproduces exactly what `SharingScreen` does around this component: mirror `value`/`selected` in
 * local state, clear `selected` on every edit, set both on a pick, let `Invite` go live once
 * somebody is picked, and name the list being shared. Driving the real prop contract this way,
 * rather than a synthetic harness, is what proves the contract works end to end.
 */
function Harness({
  onInvite = () => {},
  onSelect = () => {},
}: {
  onInvite?: () => void;
  onSelect?: (target: InviteTarget) => void;
}) {
  const [value, setValue] = useState('');
  const [selected, setSelected] = useState<InviteTarget | null>(null);

  return (
    <UserAutocomplete
      value={value}
      onChangeText={(text) => {
        setValue(text);
        setSelected(null);
      }}
      onSelect={(target) => {
        onSelect(target);
        setSelected(target);
        setValue(target.kind === 'person' ? target.name : target.email);
      }}
      selected={selected}
      canInvite={selected !== null}
      onInvite={onInvite}
      listId="l1"
    />
  );
}

/** The field's placeholder and VoiceOver name: a name or, since task 47, an email address. */
const FIELD = 'Name or email';

async function advanceDebounce() {
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
}

it('does not search under 3 trimmed characters', async () => {
  jest.useFakeTimers();
  await render(<Harness />);

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'al');
  await advanceDebounce();

  expect(searchUsers).not.toHaveBeenCalled();
});

it('collapses a burst of keystrokes into one debounced search', async () => {
  jest.useFakeTimers();
  await render(<Harness />);

  const input = screen.getByLabelText(FIELD);
  await fireEvent.changeText(input, 'a');
  await fireEvent.changeText(input, 'al');
  await fireEvent.changeText(input, 'ali');
  await advanceDebounce();

  expect(searchUsers).toHaveBeenCalledTimes(1);
  expect(searchUsers).toHaveBeenCalledWith('ali', 'l1');
});

it('searches once the debounce settles at 3 or more characters', async () => {
  jest.useFakeTimers();
  await render(<Harness />);

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'ali');
  await advanceDebounce();

  expect(searchUsers).toHaveBeenCalledWith('ali', 'l1');
});

/**
 * The list goes with every search: an owner is not offered its members or anyone already invited to
 * it — the database's filter, before it picks five (task 28).
 */
it('names the list being shared in every search', async () => {
  jest.useFakeTimers();
  await render(<Harness />);

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'ali');
  await advanceDebounce();

  expect(jest.mocked(searchUsers).mock.calls).toEqual([['ali', 'l1']]);
});

it('renders whatever the server returns, up to 5, as labelled rows', async () => {
  jest.mocked(searchUsers).mockResolvedValue({
    users: [
      { userId: 'u1', name: 'Alice' },
      { userId: 'u2', name: 'Alicia' },
      { userId: 'u3', name: 'Alison' },
      { userId: 'u4', name: 'Allison' },
      { userId: 'u5', name: 'Ally' },
    ],
    error: null,
  });

  jest.useFakeTimers();
  await render(<Harness />);

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'ali');
  await advanceDebounce();

  expect(await screen.findByLabelText('Invite Alice')).toBeOnTheScreen();
  expect(screen.getByLabelText('Invite Alicia')).toBeOnTheScreen();
  expect(screen.getByLabelText('Invite Alison')).toBeOnTheScreen();
  expect(screen.getByLabelText('Invite Allison')).toBeOnTheScreen();
  expect(screen.getByLabelText('Invite Ally')).toBeOnTheScreen();
});

it('selecting calls onSelect and clears the suggestion list', async () => {
  jest.mocked(searchUsers).mockResolvedValue({
    users: [{ userId: 'u1', name: 'Carol' }],
    error: null,
  });

  jest.useFakeTimers();
  await render(<Harness />);

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'car');
  await advanceDebounce();

  await fireEvent.press(await screen.findByLabelText('Invite Carol'));

  expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('Carol');
  expect(screen.queryByLabelText('Invite Carol')).not.toBeOnTheScreen();
});

it('editing after a selection clears it and searches again', async () => {
  jest.mocked(searchUsers).mockResolvedValue({
    users: [{ userId: 'u1', name: 'Carol' }],
    error: null,
  });

  jest.useFakeTimers();
  await render(<Harness />);

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'car');
  await advanceDebounce();
  await fireEvent.press(await screen.findByLabelText('Invite Carol'));

  jest.mocked(searchUsers).mockClear();
  jest.mocked(searchUsers).mockResolvedValue({
    users: [{ userId: 'u2', name: 'Caroline' }],
    error: null,
  });

  await fireEvent.changeText(screen.getByLabelText(FIELD), 'Caro');
  await advanceDebounce();

  expect(searchUsers).toHaveBeenCalledWith('Caro', 'l1');
  expect(await screen.findByLabelText('Invite Caroline')).toBeOnTheScreen();
});

it('keeps Invite inside the bar, live only once the caller says so', async () => {
  jest.mocked(searchUsers).mockResolvedValue({
    users: [{ userId: 'u1', name: 'Carol' }],
    error: null,
  });
  const onInvite = jest.fn();

  jest.useFakeTimers();
  await render(<Harness onInvite={onInvite} />);

  expect(screen.getByLabelText('Invite')).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText(FIELD), 'car');
  await advanceDebounce();
  expect(screen.getByLabelText('Invite')).toBeDisabled();

  await fireEvent.press(await screen.findByLabelText('Invite Carol'));
  expect(screen.getByLabelText('Invite')).not.toBeDisabled();

  await fireEvent.press(screen.getByLabelText('Invite'));
  expect(onInvite).toHaveBeenCalledTimes(1);
  // The caller clears the field once the invitation lands; the bar does not do it for them.
  expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('Carol');
});

/**
 * Task 47: the bar takes an email address too. The address row and the no-match line, with the
 * strings step 2 and its address cue signed off.
 */
describe('inviting by email address', () => {
  const NO_MATCH = "No one found. If they're not on ShoppingLoop yet, type their email address.";

  it('says a name or an email goes in the field, as its placeholder and its label', async () => {
    await render(<Harness />);

    expect(screen.getByPlaceholderText(FIELD)).toBeOnTheScreen();
    expect(screen.getByLabelText(FIELD)).toBe(screen.getByPlaceholderText(FIELD));
  });

  it('offers a whole address first, above the names the search still turns up', async () => {
    jest.mocked(searchUsers).mockResolvedValue({
      users: [{ userId: 'u1', name: 'anna@example.com fan' }],
      error: null,
    });

    jest.useFakeTimers();
    await render(<Harness />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'anna@example.com');
    expect(screen.getByLabelText('Invite anna@example.com by email')).toBeOnTheScreen();
    await advanceDebounce();

    expect(searchUsers).toHaveBeenCalledWith('anna@example.com', 'l1');
    const rows = await screen.findAllByRole('button', { name: /^Invite / });
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'Invite anna@example.com by email',
      'Invite anna@example.com fan',
    ]);
    expect(screen.getByText('Invite by email')).toBeOnTheScreen();
  });

  it('offers no address row for text that is not a whole address', async () => {
    jest.useFakeTimers();
    await render(<Harness />);

    for (const text of ['anna', 'anna@', 'anna@example', 'anna @example.com']) {
      await fireEvent.changeText(screen.getByLabelText(FIELD), text);
      await advanceDebounce();
      expect(screen.queryByText('Invite by email')).not.toBeOnTheScreen();
    }
  });

  it('shows and picks the address trimmed and lowercased, and lets Invite go live', async () => {
    const onSelect = jest.fn();
    await render(<Harness onSelect={onSelect} />);

    expect(screen.getByLabelText('Invite')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText(FIELD), ' Anna.Kowalska@Gmail.com ');
    expect(screen.getByText('anna.kowalska@gmail.com')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Invite anna.kowalska@gmail.com by email'));

    expect(onSelect).toHaveBeenCalledWith({ kind: 'address', email: 'anna.kowalska@gmail.com' });
    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('anna.kowalska@gmail.com');
    expect(screen.queryByText('Invite by email')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Invite')).not.toBeDisabled();
  });

  it('picks a person as a person', async () => {
    jest.mocked(searchUsers).mockResolvedValue({ users: [{ userId: 'u1', name: 'Carol' }], error: null });
    const onSelect = jest.fn();

    jest.useFakeTimers();
    await render(<Harness onSelect={onSelect} />);
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'car');
    await advanceDebounce();
    await fireEvent.press(await screen.findByLabelText('Invite Carol'));

    expect(onSelect).toHaveBeenCalledWith({ kind: 'person', userId: 'u1', name: 'Carol' });
  });

  it('says nobody was found, and to type an address, when a name search answers with nobody', async () => {
    jest.useFakeTimers();
    await render(<Harness />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Anna Kowalska');
    await advanceDebounce();

    expect(await screen.findByText(NO_MATCH)).toBeOnTheScreen();
    // Plain text: nothing to press.
    expect(screen.queryAllByRole('button', { name: /^Invite ./ })).toEqual([]);
  });

  it('shows the no-match line only for the text the answer was for, never while a search is pending', async () => {
    jest.useFakeTimers();
    await render(<Harness />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Anna');
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();
    await advanceDebounce();
    expect(await screen.findByText(NO_MATCH)).toBeOnTheScreen();

    // Typing on: the answer was for "Anna", and the debounce for "Annab" has not settled.
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Annab');
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();
  });

  it('says nothing while the search for the text is still out', async () => {
    jest.useFakeTimers();
    await render(<Harness />);
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Anna');
    await advanceDebounce();
    expect(await screen.findByText(NO_MATCH)).toBeOnTheScreen();

    let answer: (value: Awaited<ReturnType<typeof searchUsers>>) => void = () => {};
    jest.mocked(searchUsers).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Annabel');
    await advanceDebounce();
    expect(searchUsers).toHaveBeenLastCalledWith('Annabel', 'l1');
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();

    await act(async () => answer({ users: [], error: null }));
    expect(screen.getByText(NO_MATCH)).toBeOnTheScreen();
  });

  it('says nothing for a failed search', async () => {
    jest.mocked(searchUsers).mockResolvedValue({ users: null, error: 'JWT expired' });

    jest.useFakeTimers();
    await render(<Harness />);
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Anna');
    await advanceDebounce();

    expect(searchUsers).toHaveBeenCalled();
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();
  });

  it('says nothing under 3 characters, or once an @ is typed', async () => {
    jest.useFakeTimers();
    await render(<Harness />);

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'An');
    await advanceDebounce();
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'anna@exa');
    await advanceDebounce();
    expect(searchUsers).toHaveBeenCalledWith('anna@exa', 'l1');
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();
  });

  it('shows the people found, not the line, when the search turns somebody up', async () => {
    jest.mocked(searchUsers).mockResolvedValue({ users: [{ userId: 'u1', name: 'Anna Nowak' }], error: null });

    jest.useFakeTimers();
    await render(<Harness />);
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Anna');
    await advanceDebounce();

    expect(await screen.findByLabelText('Invite Anna Nowak')).toBeOnTheScreen();
    expect(screen.queryByText(NO_MATCH)).not.toBeOnTheScreen();
  });
});
