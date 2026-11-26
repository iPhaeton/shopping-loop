import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchLists } from '../../lib/listsApi';
import {
  fetchInvitations,
  fetchMembers,
  inviteByEmail,
  inviteToList,
  leaveList,
  removeMember,
  searchUsers,
  setMemberRole,
  withdrawInvitation,
} from '../../lib/membersApi';
import type { Member, PendingInvitation, UserSuggestion } from '../../lib/membersApi/types';
import { subscribeToChanges } from '../../lib/listsChannel';
import { fetchProfile } from '../../lib/profileApi';
import { supabase } from '../../lib/supabase';
import type { SharingScreenProps } from '../../navigation/types';
import { ListsProvider } from '../../state/ListsContext';
import { SessionProvider } from '../../state/SessionContext';
import type { List, Role } from '../../state/types';
import { SharingScreen } from './index';

/**
 * `src/lib/listsApi/index.ts` is mocked at the module boundary, as every list suite does — the provider
 * still reads and writes through it. `src/lib/membersApi/index.ts` is this screen's own seam: it calls
 * the roster and invitation RPCs directly rather than through the provider, since neither is in
 * `State`, neither is cached, and their writes deliberately skip the outbox, so what is worth
 * asserting is which function was called with what — and what the screen does with the answer.
 */
jest.mock('../../lib/listsApi', () => ({
  fetchLists: jest.fn(async () => ({ lists: [], next: null, error: null })),
  fetchListCounts: jest.fn(async () => ({ counts: { owned: 0, total: 0 }, error: null })),
  fetchList: jest.fn(async () => ({ list: null, error: null })),
  fetchItems: jest.fn(async () => ({ items: [], next: null, error: null })),
  fetchItem: jest.fn(async () => ({ item: null, error: null })),
  fetchItemsByIds: jest.fn(async () => ({ items: [], error: null })),
  insertList: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  addItem: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  setItemDone: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  renameList: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  setListDeleted: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  setItemDeleted: jest.fn(async () => ({ error: null, verdict: 'ok' })),
}));

jest.mock('../../lib/membersApi', () => ({
  fetchMembers: jest.fn(),
  fetchInvitations: jest.fn(),
  searchUsers: jest.fn(),
  inviteToList: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  inviteByEmail: jest.fn(async () => ({ error: null, verdict: 'ok', dailyCapReached: false })),
  withdrawInvitation: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  setMemberRole: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  removeMember: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  leaveList: jest.fn(async () => ({ error: null, verdict: 'ok' })),
}));

/** The provider opens a realtime channel once it is ready; stubbed so no websocket is involved.
 * The mock is also the handle: it captures `onNudge` (`ListsContext`'s combined onChange/
 * onResubscribe wrapper) so a test can deliver a nudge by hand, the same technique
 * `ListsContext.test.tsx` uses. */
jest.mock('../../lib/listsChannel', () => ({ subscribeToChanges: jest.fn() }));

/**
 * The screen now reads `useSession()` too, for the sign-out a revoked-session refusal triggers — so
 * this needs the same `src/lib/supabase.ts` mock the auth suites use, not just `listsApi`.
 */
jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signInWithOtp: jest.fn(),
      verifyOtp: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

/**
 * What the database holds, as `fetchLists` answers it: one stream at a time, the lists with no
 * tombstone to the live stream and the rest to the bin, a single page each.
 */
function serveLists(lists: List[]) {
  jest.mocked(fetchLists).mockImplementation(async (stream) => ({
    lists: lists.filter((list) => (list.deletedAt === null) === (stream === 'live')),
    next: null,
    error: null,
  }));
}

const auth = supabase.auth as unknown as {
  getSession: jest.Mock;
  onAuthStateChange: jest.Mock;
  signOut: jest.Mock;
};

/** `SessionContext` imports this at the module boundary; the native module has no jest-safe stand-in. */
jest.mock('../../lib/googleSignIn', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('../../lib/appleSignIn', () => ({ signInWithApple: jest.fn() }));

/** `SessionProvider` resolves the account's own name on every sign-in now; unmocked, the real module
 * reaches for the real Supabase client. This screen never reads it directly, so the default value
 * doesn't matter — only that it resolves. */
jest.mock('../../lib/profileApi', () => ({ fetchProfile: jest.fn(), setName: jest.fn() }));

/** The signed-in account, matching the `userId` the provider is given below. `name: null` — neither
 * has cleared the name gate yet — so the roster falls back to email, exactly like a pre-migration
 * row; every label below keeps asserting on the email for that reason. */
const ALICE: Member = { userId: 'u1', email: 'alice@example.com', name: null, role: 'owner' };
const BOB: Member = { userId: 'u2', email: 'bob@example.com', name: null, role: 'reader' };

const navigation = { navigate: jest.fn(), popToTop: jest.fn(), setOptions: jest.fn(), goBack: jest.fn() };

function sharingProps(listId: string) {
  return { navigation, route: { params: { listId } } } as unknown as SharingScreenProps;
}

/** Captured from `subscribeToChanges` in `beforeEach` below — delivers a realtime nudge the way
 * `ListsContext`'s own subscription effect would, `listId` omitted for a resubscribe/malformed
 * payload, `itemId` given for a change to one of the list's rows. */
let nudge: (listId?: string, itemId?: string) => void = () => {};

afterEach(() => {
  jest.useRealTimers();
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();

  jest.mocked(inviteToList).mockResolvedValue({ error: null, verdict: 'ok' });
  jest.mocked(inviteByEmail).mockResolvedValue({ error: null, verdict: 'ok', dailyCapReached: false });
  jest.mocked(withdrawInvitation).mockResolvedValue({ error: null, verdict: 'ok' });
  jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });
  jest.mocked(setMemberRole).mockResolvedValue({ error: null, verdict: 'ok' });
  jest.mocked(removeMember).mockResolvedValue({ error: null, verdict: 'ok' });
  jest.mocked(leaveList).mockResolvedValue({ error: null, verdict: 'ok' });
  jest.mocked(fetchMembers).mockResolvedValue({ members: [ALICE, BOB], error: null });
  jest.mocked(fetchProfile).mockResolvedValue({ name: 'Alice', error: null });
  jest.mocked(searchUsers).mockResolvedValue({ users: [], error: null });

  auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: jest.fn() } } });
  auth.signOut.mockResolvedValue({ error: null });

  jest.mocked(subscribeToChanges).mockImplementation((_userId, onChange) => {
    nudge = onChange;
    return () => {};
  });
});

/** What every test renders under: the real session and list providers, over the mocked API seams. */
function withProviders(children: ReactNode) {
  return (
    <SessionProvider>
      <ListsProvider userId="u1" onSessionRevoked={() => {}}>
        {children}
      </ListsProvider>
    </SessionProvider>
  );
}

/** Renders the screen for a list the signed-in account holds `role` on. */
async function renderScreen(role: Role = 'owner') {
  serveLists([{ id: 'l1', name: 'Groceries', role, deletedAt: null, joinedAt: null, itemsLoaded: false, items: [], nextLive: null, nextBin: null }]);

  await render(withProviders(<SharingScreen {...sharingProps('l1')} />));

  // The roster arrives a microtask after the list does.
  await screen.findByText('bob@example.com');
}

/** The invite field's VoiceOver name (task 47's address cue). */
const FIELD = 'Name or email';

/**
 * Types a name, advances `UserAutocomplete`'s 300ms debounce, and taps the suggestion that comes
 * back — now the only way to reach a `selected` state, since typed text alone is no longer enough to
 * invite. Callers must have `jest.useFakeTimers()` active already.
 */
async function pickSuggestion(user: UserSuggestion) {
  jest.mocked(searchUsers).mockResolvedValue({ users: [user], error: null });
  await fireEvent.changeText(screen.getByLabelText(FIELD), user.name);
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  await fireEvent.press(await screen.findByLabelText(`Invite ${user.name}`));
}

it('shows everyone with access, and which one is you', async () => {
  await renderScreen();

  expect(screen.getByText('alice@example.com (you)')).toBeOnTheScreen();
  expect(screen.getByText('bob@example.com')).toBeOnTheScreen();
  expect(fetchMembers).toHaveBeenCalledWith('l1');
});

it("shows a member's name instead of their email once they have one", async () => {
  jest
    .mocked(fetchMembers)
    .mockResolvedValue({ members: [ALICE, { ...BOB, name: 'Bob' }], error: null });
  serveLists([{ id: 'l1', name: 'Groceries', role: 'owner', deletedAt: null, joinedAt: null, itemsLoaded: false, items: [], nextLive: null, nextBin: null }]);

  await render(withProviders(<SharingScreen {...sharingProps('l1')} />));

  expect(await screen.findByText('Bob')).toBeOnTheScreen();
  expect(screen.queryByText('bob@example.com')).not.toBeOnTheScreen();
  // Every label built from the member switches to the name too, matching what's now on screen.
  expect(screen.getByLabelText('Remove Bob')).toBeOnTheScreen();
});

it('says the roster is on its way before it arrives', async () => {
  jest.mocked(fetchMembers).mockReturnValue(new Promise(() => {}));
  serveLists([{ id: 'l1', name: 'Groceries', role: 'owner', deletedAt: null, joinedAt: null, itemsLoaded: false, items: [], nextLive: null, nextBin: null }]);

  await render(withProviders(<SharingScreen {...sharingProps('l1')} />));

  expect(screen.getByLabelText('Loading who has access')).toBeOnTheScreen();
});

it('falls back to a not-found state for an unknown list, which still has a way back', async () => {
  await render(withProviders(<SharingScreen {...sharingProps('does-not-exist')} />));

  expect(screen.getByText('List not found')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Back'));
  expect(navigation.goBack).toHaveBeenCalled();
});

it('goes back through its own drawn Back button', async () => {
  await renderScreen();

  await fireEvent.press(screen.getByLabelText('Back'));

  expect(navigation.goBack).toHaveBeenCalled();
  expect(screen.getByRole('header', { name: 'Sharing' })).toBeOnTheScreen();
});

/**
 * The roster is readable by every member — `list_members_of` is gated on the caller's own
 * membership, not on ownership — so "who else can see my shopping list" is a question a reader gets
 * an answer to. Changing the answer is another matter.
 */
describe('somebody who is not an owner', () => {
  it('sees who has access but is given nothing to change about anybody else', async () => {
    await renderScreen('reader');

    expect(screen.getByText('bob@example.com')).toBeOnTheScreen();
    expect(screen.getByText('Only an owner can change who has access.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Remove bob@example.com')).not.toBeOnTheScreen();
  });

  it("sees each other member's role, and no way to change it", async () => {
    await renderScreen('reader');

    // Bob's badge. Drawn capitalized; the text itself is the role as the database names it.
    expect(screen.getByText('reader')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Set bob@example.com to writer')).not.toBeOnTheScreen();
  });

  it('is offered a way to leave, on their own row only', async () => {
    await renderScreen('reader');

    expect(screen.getByLabelText('Leave list')).toBeOnTheScreen();
    // Bob's row stays plain text — a non-owner cannot act on anyone but themselves.
    expect(screen.queryByLabelText('Leave bob@example.com')).not.toBeOnTheScreen();
  });

  it('does not leave until the confirm step is pressed', async () => {
    await renderScreen('reader');

    await fireEvent.press(screen.getByLabelText('Leave list'));

    expect(leaveList).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Confirm leave list')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Confirm leave list'));
    expect(leaveList).toHaveBeenCalledWith('l1');
  });

  it('cancels out of the confirm step without leaving', async () => {
    await renderScreen('reader');

    await fireEvent.press(screen.getByLabelText('Leave list'));
    await fireEvent.press(screen.getByLabelText('Cancel'));

    expect(leaveList).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Leave list')).toBeOnTheScreen();
  });

  it('leaves the screen once the list is left', async () => {
    jest
      .mocked(fetchMembers)
      .mockResolvedValueOnce({ members: [ALICE, BOB], error: null })
      .mockResolvedValueOnce({ members: [BOB], error: null });

    await renderScreen('reader');
    await fireEvent.press(screen.getByLabelText('Leave list'));
    await fireEvent.press(screen.getByLabelText('Confirm leave list'));

    expect(navigation.popToTop).toHaveBeenCalled();
  });

  it('collapses back to the plain button and shows why when leaving is refused', async () => {
    jest
      .mocked(leaveList)
      .mockResolvedValue({ error: 'you are not a member of this list', verdict: 'permanent' });

    await renderScreen('reader');
    await fireEvent.press(screen.getByLabelText('Leave list'));
    await fireEvent.press(screen.getByLabelText('Confirm leave list'));

    expect(await screen.findByText('you are not a member of this list')).toBeOnTheScreen();
    expect(screen.getByLabelText('Leave list')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Confirm leave list')).not.toBeOnTheScreen();
  });

  it('signs out this device instead of showing a refusal for a revoked session, when leaving', async () => {
    jest.mocked(leaveList).mockResolvedValue({
      error: 'this device has been signed out',
      verdict: 'permanent',
      sessionRevoked: true,
    });

    await renderScreen('reader');
    await fireEvent.press(screen.getByLabelText('Leave list'));
    await fireEvent.press(screen.getByLabelText('Confirm leave list'));

    await act(async () => {});
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(screen.queryByText('this device has been signed out')).not.toBeOnTheScreen();
  });
});

describe('an owner', () => {
  it('invites the account picked, with the role picked', async () => {
    jest.useFakeTimers();
    await renderScreen();

    await pickSuggestion({ userId: 'u3', name: 'Carol' });
    await fireEvent.press(screen.getByLabelText('Invite as owner'));
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(inviteToList).toHaveBeenCalledWith('l1', 'u3', 'owner');
    // The roster and the invitations are re-read rather than patched in memory: the database is
    // what decides.
    expect(fetchMembers).toHaveBeenCalledTimes(2);
    expect(fetchInvitations).toHaveBeenCalledTimes(2);
  });

  it('keeps Invite in the bar, disabled, and offers a role only once somebody is picked', async () => {
    jest.useFakeTimers();
    await renderScreen();

    expect(screen.getByLabelText('Invite')).toBeDisabled();
    expect(screen.queryByLabelText('Invite as writer')).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Car');
    expect(screen.queryByLabelText('Invite as writer')).not.toBeOnTheScreen();

    await pickSuggestion({ userId: 'u3', name: 'Carol' });
    expect(screen.getByLabelText('Invite as writer')).toBeChecked();
    expect(screen.getByLabelText('Invite')).not.toBeDisabled();

    // Editing the name drops the pick, and the role goes with it.
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Caro');
    expect(screen.queryByLabelText('Invite as writer')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Invite')).toBeDisabled();
  });

  it('keeps the picked role while the pick is dropped and made again', async () => {
    jest.useFakeTimers();
    await renderScreen();

    await pickSuggestion({ userId: 'u3', name: 'Carol' });
    await fireEvent.press(screen.getByLabelText('Invite as owner'));
    await fireEvent.changeText(screen.getByLabelText(FIELD), '');
    await pickSuggestion({ userId: 'u3', name: 'Carol' });

    expect(screen.getByLabelText('Invite as owner')).toBeChecked();
  });

  it('will not invite without picking a suggestion', async () => {
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'Carol');
    expect(screen.getByLabelText('Invite')).toBeDisabled();

    await fireEvent.press(screen.getByLabelText('Invite'));
    expect(inviteToList).not.toHaveBeenCalled();
  });

  it('clears the invite field once the invitation is sent', async () => {
    jest.useFakeTimers();
    await renderScreen();

    await pickSuggestion({ userId: 'u3', name: 'Carol' });
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('');
  });

  it('changes somebody else role', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Set bob@example.com to writer'));

    expect(setMemberRole).toHaveBeenCalledWith('l1', 'u2', 'writer');
  });

  it('removes somebody, after confirming', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
    expect(removeMember).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));
    expect(removeMember).toHaveBeenCalledWith('l1', 'u2');
  });

  /**
   * `confirmingRemoveUserId` used to only clear on a refusal. A successful removal left the id
   * sitting in state — invisible while that row was gone, but if the same account was re-invited
   * and landed back on the same `userId`, its new row matched the stale id and opened straight into
   * the confirm view nobody had pressed "Remove" on.
   */
  it('does not reopen the confirm view for an account re-invited after being removed', async () => {
    jest
      .mocked(fetchMembers)
      .mockResolvedValueOnce({ members: [ALICE, BOB], error: null })
      .mockResolvedValueOnce({ members: [ALICE], error: null })
      .mockResolvedValueOnce({ members: [ALICE, BOB], error: null });

    jest.useFakeTimers();
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
    await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));

    await pickSuggestion({ userId: 'u2', name: 'Bob' });
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(inviteToList).toHaveBeenCalledWith('l1', 'u2', 'writer');
    expect(await screen.findByLabelText('Remove bob@example.com')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Confirm remove bob@example.com')).not.toBeOnTheScreen();
  });

  it('does not remove until the confirm step is pressed', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));

    expect(removeMember).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Confirm remove bob@example.com')).toBeOnTheScreen();
  });

  it('cancels out of the confirm step without removing', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
    await fireEvent.press(screen.getByLabelText('Cancel'));

    expect(removeMember).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Remove bob@example.com')).toBeOnTheScreen();
  });

  it('collapses back to the plain button and shows why when a removal is refused', async () => {
    jest
      .mocked(removeMember)
      .mockResolvedValue({ error: 'that person is not a member of this list', verdict: 'permanent' });

    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
    await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));

    expect(await screen.findByText('that person is not a member of this list')).toBeOnTheScreen();
    expect(screen.getByLabelText('Remove bob@example.com')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Confirm remove bob@example.com')).not.toBeOnTheScreen();
  });

  /** `leaveList` is a reader/writer's path — an owner still removes themselves through the same
   * `Remove`-then-confirm control used on every row, not the reader/writer `Leave list` control. */
  it("still uses Remove on their own row, not the reader/writer 'Leave list' control", async () => {
    await renderScreen();

    expect(screen.getByLabelText('Remove alice@example.com')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Leave list')).not.toBeOnTheScreen();
  });
});

// --- Invitations (task 28) ----------------------------------------------------------------------

/** Carol, invited as a reader two days before `NOW`. */
const NOW = Date.parse('2026-10-09T12:00:00Z');
const CAROL: PendingInvitation = {
  kind: 'person',
  invitationId: 'inv1',
  userId: 'u3',
  name: 'Carol',
  role: 'reader',
  createdAt: '2026-10-07T11:00:00Z',
};

describe('the Invited section', () => {
  // Fake timers for the clock the ages are measured from, and for `pickSuggestion`'s debounce.
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [CAROL], error: null });
  });

  it('lists who an owner has invited, with the role and how long ago', async () => {
    await renderScreen();

    expect(await screen.findByText('Carol')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Invited' })).toBeOnTheScreen();
    expect(screen.getByText('reader')).toBeOnTheScreen();
    expect(screen.getByText('Invited 2 d ago')).toBeOnTheScreen();
    expect(fetchInvitations).toHaveBeenCalledWith('l1');
  });

  /** The database gives a non-owner an empty list anyway; the screen does not draw one either way. */
  it('is not shown to somebody who is not an owner', async () => {
    await renderScreen('writer');

    expect(screen.queryByRole('header', { name: 'Invited' })).not.toBeOnTheScreen();
    expect(screen.queryByText('Carol')).not.toBeOnTheScreen();
  });

  it('is not shown while nobody is invited', async () => {
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });

    await renderScreen();

    expect(screen.queryByRole('header', { name: 'Invited' })).not.toBeOnTheScreen();
  });

  it('withdraws an invitation, after confirming', async () => {
    await renderScreen();
    await screen.findByText('Carol');

    await fireEvent.press(screen.getByLabelText("Withdraw Carol's invitation"));
    expect(withdrawInvitation).not.toHaveBeenCalled();
    expect(screen.getByText("Carol's invitation will be withdrawn.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Withdraw Carol's invitation")).not.toBeOnTheScreen();

    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });
    await fireEvent.press(screen.getByLabelText("Confirm withdraw Carol's invitation"));

    expect(withdrawInvitation).toHaveBeenCalledWith('inv1');
    expect(screen.queryByText('Carol')).not.toBeOnTheScreen();
  });

  it('cancels out of the withdraw confirm without withdrawing', async () => {
    await renderScreen();
    await screen.findByText('Carol');

    await fireEvent.press(screen.getByLabelText("Withdraw Carol's invitation"));
    await fireEvent.press(screen.getByLabelText('Cancel'));

    expect(withdrawInvitation).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Withdraw Carol's invitation")).toBeOnTheScreen();
  });

  it('shows why a withdrawal was refused', async () => {
    jest
      .mocked(withdrawInvitation)
      .mockResolvedValue({ error: 'this invitation is no longer open', verdict: 'permanent' });

    await renderScreen();
    await screen.findByText('Carol');
    await fireEvent.press(screen.getByLabelText("Withdraw Carol's invitation"));
    await fireEvent.press(screen.getByLabelText("Confirm withdraw Carol's invitation"));

    expect(await screen.findByText('this invitation is no longer open')).toBeOnTheScreen();
    expect(screen.getByLabelText("Withdraw Carol's invitation")).toBeOnTheScreen();
  });

  /** An invitation adds nobody: the person waits under Invited, never on the roster, until they accept. */
  it('shows somebody just invited under Invited, not with access', async () => {
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });
    await renderScreen();

    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [CAROL], error: null });
    await pickSuggestion({ userId: 'u3', name: 'Carol' });
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(await screen.findByText('Invited 2 d ago')).toBeOnTheScreen();
    expect(screen.getAllByText('Carol')).toHaveLength(1);
  });
});

describe('the warnings before losing access', () => {
  it('says somebody removed can come back only by invitation', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));

    expect(
      screen.getByText('bob@example.com will lose access to this list until someone invites them again.')
    ).toBeOnTheScreen();
  });

  it('says the same to an owner removing themselves', async () => {
    jest.mocked(fetchMembers).mockResolvedValue({ members: [ALICE, { ...BOB, role: 'owner' }], error: null });
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Remove alice@example.com'));

    expect(
      screen.getByText("You'll lose access to this list until someone invites you again.")
    ).toBeOnTheScreen();
  });

  it('says the same to somebody leaving', async () => {
    jest.mocked(fetchMembers).mockResolvedValue({ members: [{ ...ALICE, role: 'writer' }, BOB], error: null });
    await renderScreen('writer');

    await fireEvent.press(screen.getByLabelText('Leave list'));

    expect(
      screen.getByText("You'll lose access to this list until someone invites you again.")
    ).toBeOnTheScreen();
  });
});

// --- When it goes wrong -------------------------------------------------------------------------

/**
 * A search suggestion can go stale between being shown and being tapped: `verdictFor` classifies
 * `P0002` by its SQLSTATE (PostgREST answers it with a 500, and a 500 otherwise means "try again"),
 * because the target account existed a moment ago and no longer does. Picking a name is no longer a
 * typo path the way an unresolved email address once was — a suggestion only ever names a real
 * account at search time.
 */
it('renders the database refusal for a suggestion whose account is gone', async () => {
  jest
    .mocked(inviteToList)
    .mockResolvedValue({ error: 'that account no longer exists', verdict: 'permanent' });

  jest.useFakeTimers();
  await renderScreen();
  await pickSuggestion({ userId: 'u3', name: 'Carol' });
  await fireEvent.press(screen.getByLabelText('Invite'));

  expect(await screen.findByText('that account no longer exists')).toBeOnTheScreen();
  // The name stays in the field, since `run()` never clears it on failure.
  expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('Carol');
});

/**
 * The list limits (task 23 step 2) reach this screen in the database's own words — an owner reading
 * about somebody else — never as the second-person sentence the Lists screen and the red banner use
 * for your own lists. Since task 28 only a promotion meets them here: an invitation is checked when
 * it is accepted, by the invitee. A promotion checks the total first, so a member on 1,000 lists
 * cannot be made an owner either.
 */
it('renders the database refusal for promoting somebody already on 1,000 lists', async () => {
  jest
    .mocked(setMemberRole)
    .mockResolvedValue({ error: 'they are already on 1,000 lists', verdict: 'permanent' });

  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Set bob@example.com to owner'));

  expect(await screen.findByText('they are already on 1,000 lists')).toBeOnTheScreen();
});

/** An "already" refusal is `22023` and permanent, shown as the database words it. */
it('renders the database refusal for somebody already invited', async () => {
  jest
    .mocked(inviteToList)
    .mockResolvedValue({ error: 'they have already been invited', verdict: 'permanent' });

  jest.useFakeTimers();
  await renderScreen();
  await pickSuggestion({ userId: 'u3', name: 'Carol' });
  await fireEvent.press(screen.getByLabelText('Invite'));

  expect(await screen.findByText('they have already been invited')).toBeOnTheScreen();
});

it('renders the database refusal for promoting somebody who already owns 100 lists', async () => {
  jest
    .mocked(setMemberRole)
    .mockResolvedValue({ error: 'they already own 100 lists', verdict: 'permanent' });

  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Set bob@example.com to owner'));

  expect(setMemberRole).toHaveBeenCalledWith('l1', 'u2', 'owner');
  expect(await screen.findByText('they already own 100 lists')).toBeOnTheScreen();
});

/**
 * A membership write can be refused for the same reason a queued write is: this device's own
 * session was revoked elsewhere. It must hand off to sign-out rather than show a roster refusal the
 * screen is about to be replaced anyway.
 */
it('signs out this device instead of showing a refusal for a revoked session', async () => {
  jest.mocked(removeMember).mockResolvedValue({
    error: 'this device has been signed out',
    verdict: 'permanent',
    sessionRevoked: true,
  });

  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
  await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));

  await act(async () => {});
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(screen.queryByText('this device has been signed out')).not.toBeOnTheScreen();
});

/** The one screen in the app that cannot work offline, so it says so rather than queueing. */
it('says a connection is needed when the request never arrives', async () => {
  jest
    .mocked(inviteToList)
    .mockResolvedValue({ error: 'TypeError: Failed to fetch', verdict: 'retryable' });

  jest.useFakeTimers();
  await renderScreen();
  await pickSuggestion({ userId: 'u3', name: 'Carol' });
  await fireEvent.press(screen.getByLabelText('Invite'));

  expect(
    await screen.findByText('You need a connection to change who has access.')
  ).toBeOnTheScreen();
});

it('disables the controls while a request is in flight', async () => {
  let settle = (_result: { error: string | null; verdict: 'ok' }) => {};
  jest.mocked(removeMember).mockReturnValue(
    new Promise((resolve) => {
      settle = resolve;
    })
  );

  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
  await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));

  expect(screen.getByLabelText('Confirm remove bob@example.com')).toBeDisabled();
  expect(screen.getByLabelText('Cancel')).toBeDisabled();

  await act(async () => settle({ error: null, verdict: 'ok' }));
});

// --- The last owner ------------------------------------------------------------------------------

/**
 * `keep_last_owner` is a trigger, so it has the final say and its refusal is still rendered when it
 * comes. Disabling the control is the courtesy on top: the same wording, computed from the roster.
 */
describe('the only owner a list has', () => {
  beforeEach(() => {
    jest.mocked(fetchMembers).mockResolvedValue({ members: [ALICE, BOB], error: null });
  });

  it('cannot demote or remove themselves', async () => {
    await renderScreen();

    expect(screen.getByLabelText('Set alice@example.com to reader')).toBeDisabled();
    expect(screen.getByLabelText('Remove alice@example.com')).toBeDisabled();
    expect(screen.getByText('A list must keep at least one owner.')).toBeOnTheScreen();
  });

  it('can still act on everybody else', async () => {
    await renderScreen();

    expect(screen.getByLabelText('Remove bob@example.com')).not.toBeDisabled();
  });

  it('is free to leave once somebody else is an owner too', async () => {
    jest
      .mocked(fetchMembers)
      .mockResolvedValue({ members: [ALICE, { ...BOB, role: 'owner' }], error: null });

    await renderScreen();

    expect(screen.queryByText('A list must keep at least one owner.')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Remove alice@example.com')).not.toBeDisabled();
  });
});

/** Removing yourself is legal while another owner remains — and the list stops being yours to see. */
it('leaves the screen when your own membership is gone', async () => {
  jest
    .mocked(fetchMembers)
    .mockResolvedValueOnce({ members: [ALICE, { ...BOB, role: 'owner' }], error: null })
    .mockResolvedValueOnce({ members: [{ ...BOB, role: 'owner' }], error: null });

  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Remove alice@example.com'));
  await fireEvent.press(screen.getByLabelText('Confirm remove alice@example.com'));

  expect(removeMember).toHaveBeenCalledWith('l1', 'u1');
  expect(navigation.popToTop).toHaveBeenCalled();
});

it('stays put when somebody else is removed', async () => {
  jest
    .mocked(fetchMembers)
    .mockResolvedValueOnce({ members: [ALICE, BOB], error: null })
    .mockResolvedValueOnce({ members: [ALICE], error: null });

  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
  await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));

  expect(navigation.popToTop).not.toHaveBeenCalled();
});

// --- Realtime ------------------------------------------------------------------------------

/**
 * The roster isn't in `ListsContext`'s reducer state, so it doesn't get a live update "for free"
 * the way a list's items do — `ListsContext` exposes `lastNudge` instead, and this screen reacts
 * to it directly with its own `load()`, not through `run()`: nobody here made a write.
 */
it('re-reads the roster when a nudge names this list', async () => {
  await renderScreen();
  expect(fetchMembers).toHaveBeenCalledTimes(1);

  jest
    .mocked(fetchMembers)
    .mockResolvedValueOnce({ members: [ALICE, BOB, { ...BOB, userId: 'u3', email: 'carol@example.com' }], error: null });

  await act(async () => nudge('l1'));

  expect(fetchMembers).toHaveBeenCalledTimes(2);
  expect(await screen.findByText('carol@example.com')).toBeOnTheScreen();
});

/** Task 48: a nudge that names an item says a row changed — nobody joined, left or was invited. */
it('leaves the roster alone when a nudge names an item of this list', async () => {
  await renderScreen();
  expect(fetchMembers).toHaveBeenCalledTimes(1);

  await act(async () => nudge('l1', 'i1'));

  expect(fetchMembers).toHaveBeenCalledTimes(1);
  expect(fetchInvitations).toHaveBeenCalledTimes(1);

  await act(async () => nudge('l1'));

  expect(fetchMembers).toHaveBeenCalledTimes(2);
});

/** An accept moves somebody from Invited to the roster; a decline or a withdrawal drops them. */
it('re-reads the invitations with the roster on a nudge', async () => {
  jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [CAROL], error: null });
  await renderScreen();
  expect(await screen.findByText('Carol')).toBeOnTheScreen();

  jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });
  jest
    .mocked(fetchMembers)
    .mockResolvedValue({ members: [ALICE, BOB, { ...BOB, userId: 'u3', email: 'carol@example.com', name: 'Carol' }], error: null });
  await act(async () => nudge('l1'));

  expect(fetchInvitations).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('header', { name: 'Invited' })).not.toBeOnTheScreen();
  expect(screen.getByText('Carol')).toBeOnTheScreen();
});

it('ignores a nudge naming a different list', async () => {
  await renderScreen();
  expect(fetchMembers).toHaveBeenCalledTimes(1);

  await act(async () => nudge('some-other-list'));

  expect(fetchMembers).toHaveBeenCalledTimes(1);
});

/** No `listId` is a resubscribe or a malformed payload — "not sure what changed," so this list's
 * roster is re-read too, the same call `refreshSoon` answers with `dirty = 'all'`. */
it('re-reads the roster on a nudge naming no particular list', async () => {
  await renderScreen();
  expect(fetchMembers).toHaveBeenCalledTimes(1);

  await act(async () => nudge());

  expect(fetchMembers).toHaveBeenCalledTimes(2);
});

/** The AI assistant (task 36): the floating button, which names the list it was opened from. */
it('opens the chat from the floating button, naming this list', async () => {
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'AI assistant' }));

  expect(navigation.navigate).toHaveBeenCalledWith('Chat', { listId: 'l1' });
});

// --- Inviting an email address (task 47) --------------------------------------------------------

const ANNA = 'anna.kowalska@gmail.com';
const CAP_NOTE =
  "ShoppingLoop can't send more invitation emails today. The invitation is saved, so let them know yourself.";
const HINT = 'Not joined yet? If they signed up with another address, find them by name.';
const DAY = 24 * 60 * 60 * 1000;

/** An open invitation to `email`, sent `age` ms before `NOW`. */
function addressInvitation(email: string, age: number, role: Role = 'writer'): PendingInvitation {
  return { kind: 'address', invitationId: `inv-${email}`, email, role, createdAt: new Date(NOW - age).toISOString() };
}

/** Types an address and picks the row offering it, which shows as soon as the address is whole. */
async function pickAddress(typed: string) {
  await fireEvent.changeText(screen.getByLabelText(FIELD), typed);
  await fireEvent.press(screen.getByLabelText(`Invite ${typed.trim().toLowerCase()} by email`));
}

describe('inviting an email address', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
  });

  it('invites the address picked, lowercased, with the role picked, and clears the field', async () => {
    await renderScreen();

    await pickAddress('Anna.Kowalska@gmail.com');
    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue(ANNA);
    await fireEvent.press(screen.getByLabelText('Invite as reader'));
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(inviteByEmail).toHaveBeenCalledWith('l1', ANNA, 'reader');
    expect(inviteToList).not.toHaveBeenCalled();
    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('');
    expect(screen.queryByLabelText('Invite as reader')).not.toBeOnTheScreen();
    expect(fetchInvitations).toHaveBeenCalledTimes(2);
  });

  it("shows the inviter's daily cap where refusals show, and keeps the pick made", async () => {
    jest.mocked(inviteByEmail).mockResolvedValue({
      error: 'you can invite 10 people by email a day',
      verdict: 'permanent',
      sessionRevoked: false,
      dailyCapReached: false,
    });

    await renderScreen();
    await pickAddress(ANNA);
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(await screen.findByText('you can invite 10 people by email a day')).toBeOnTheScreen();
    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue(ANNA);
    expect(screen.getByLabelText('Invite as writer')).toBeChecked();
    expect(screen.getByLabelText('Invite')).not.toBeDisabled();
  });

  it('says no invitation email can go today when the overall daily cap holds', async () => {
    jest.mocked(inviteByEmail).mockResolvedValue({ error: null, verdict: 'ok', dailyCapReached: true });
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [addressInvitation(ANNA, 0)], error: null });

    await renderScreen();
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });
    await pickAddress(ANNA);
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [addressInvitation(ANNA, 0)], error: null });
    await fireEvent.press(screen.getByLabelText('Invite'));

    expect(await screen.findByText(CAP_NOTE)).toBeOnTheScreen();
    // The invitation is saved, and shows under Invited.
    expect(screen.getByText('Invited just now')).toBeOnTheScreen();
    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue('');
  });

  it('says nothing about the cap while it does not hold', async () => {
    await renderScreen();
    await pickAddress(ANNA);
    await fireEvent.press(screen.getByLabelText('Invite'));
    await act(async () => {});

    expect(inviteByEmail).toHaveBeenCalled();
    expect(screen.queryByText(CAP_NOTE)).not.toBeOnTheScreen();
  });

  it('drops the note at the next write on the screen', async () => {
    jest.mocked(inviteByEmail).mockResolvedValue({ error: null, verdict: 'ok', dailyCapReached: true });

    await renderScreen();
    await pickAddress(ANNA);
    await fireEvent.press(screen.getByLabelText('Invite'));
    expect(await screen.findByText(CAP_NOTE)).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Set bob@example.com to writer'));
    await act(async () => {});

    expect(screen.queryByText(CAP_NOTE)).not.toBeOnTheScreen();
  });

  it('signs out this device instead of showing a refusal for a revoked session', async () => {
    jest.mocked(inviteByEmail).mockResolvedValue({
      error: 'this device has been signed out',
      verdict: 'permanent',
      sessionRevoked: true,
      dailyCapReached: false,
    });

    await renderScreen();
    await pickAddress(ANNA);
    await fireEvent.press(screen.getByLabelText('Invite'));

    await act(async () => {});
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(screen.queryByText('this device has been signed out')).not.toBeOnTheScreen();
  });

  it('shows an address invitation by its address, never a name', async () => {
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [addressInvitation(ANNA, DAY)], error: null });

    await renderScreen();

    expect(await screen.findByText(ANNA)).toBeOnTheScreen();
    expect(screen.getByText('Invited 1 d ago')).toBeOnTheScreen();
    expect(screen.getByText('writer')).toBeOnTheScreen();
    expect(screen.getByLabelText(`Withdraw the invitation to ${ANNA}`)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/'s invitation$/)).not.toBeOnTheScreen();
  });

  it('suggests looking the person up by name under an address invitation 3 days old, not 2', async () => {
    jest.mocked(fetchInvitations).mockResolvedValue({
      invitations: [addressInvitation('old@example.com', 3 * DAY), addressInvitation('new@example.com', 3 * DAY - 1)],
      error: null,
    });

    await renderScreen();
    await screen.findByText('old@example.com');

    expect(screen.getByText('Invited 3 d ago')).toBeOnTheScreen();
    expect(screen.getByText('Invited 2 d ago')).toBeOnTheScreen();
    expect(screen.getAllByText(HINT)).toHaveLength(1);
  });

  it('never puts the hint under an invitation by name, however old', async () => {
    jest.mocked(fetchInvitations).mockResolvedValue({
      invitations: [{ ...CAROL, createdAt: new Date(NOW - 10 * DAY).toISOString() }],
      error: null,
    });

    await renderScreen();
    await screen.findByText('Carol');

    expect(screen.queryByText(HINT)).not.toBeOnTheScreen();
  });

  it('withdraws an address invitation, after a confirm naming the address', async () => {
    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [addressInvitation(ANNA, DAY)], error: null });

    await renderScreen();
    await screen.findByText(ANNA);

    await fireEvent.press(screen.getByLabelText(`Withdraw the invitation to ${ANNA}`));
    expect(withdrawInvitation).not.toHaveBeenCalled();
    expect(screen.getByText(`The invitation to ${ANNA} will be withdrawn.`)).toBeOnTheScreen();
    expect(screen.queryByLabelText(`Withdraw the invitation to ${ANNA}`)).not.toBeOnTheScreen();

    jest.mocked(fetchInvitations).mockResolvedValue({ invitations: [], error: null });
    await fireEvent.press(screen.getByLabelText(`Confirm withdraw the invitation to ${ANNA}`));

    expect(withdrawInvitation).toHaveBeenCalledWith(`inv-${ANNA}`);
    expect(screen.queryByText(ANNA)).not.toBeOnTheScreen();
  });
});

/**
 * Task 48 step 2: pulling the screen down reads who has access again, and every list beside it, as
 * coming back to the app does.
 *
 * The jest mock of `RefreshControl` renders a host with no props, so `fireEvent(view, 'refresh')` on the
 * scroll view finds no handler. The pull fires on that host instead — RNTL finds `onRefresh` on the
 * component that rendered it — and `refreshing` is read off the control the screen handed its list.
 */
describe('pull to refresh', () => {
  /** The screen's scroll view, reached from its title. */
  function scrollView() {
    let node: ReturnType<typeof screen.getByRole> | null = screen.getByRole('header', { name: 'Sharing' });
    while (node && !node.props.refreshControl) node = node.parent;
    if (!node) throw new Error('no scroll view holds a refresh control');
    return node;
  }

  /**
   * Starts a pull, inside `act`. RNTL's `fireEvent` resolves to what the handler returned — here, once
   * the pull's reads have — so the function this returns lets a held read go (`release`) and waits for
   * the pull to end, in one `act`: what follows the read renders only inside one.
   */
  async function pull() {
    const control = scrollView().children.find((child) => typeof child !== 'string' && child.type === 'RCTRefreshControl');
    let handled: Promise<unknown> = Promise.resolve();
    await act(async () => {
      handled = fireEvent(control as ReturnType<typeof screen.getByRole>, 'refresh');
    });
    return (release: () => void = () => {}) =>
      act(async () => {
        release();
        await handled;
      });
  }

  function refreshing(): boolean {
    return scrollView().props.refreshControl.props.refreshing;
  }

  /** How many times the lists were read from the top: once per full re-read. */
  const fullReads = () =>
    jest.mocked(fetchLists).mock.calls.filter(([stream, after]) => stream === 'live' && after === null).length;

  /** The next read of who has access waits for the function returned with what it answers. */
  function holdTheNextRoster() {
    let answer = (_result: Awaited<ReturnType<typeof fetchMembers>>) => {};
    const held = new Promise<Awaited<ReturnType<typeof fetchMembers>>>((resolve) => {
      answer = resolve;
    });
    jest.mocked(fetchMembers).mockReturnValueOnce(held);
    return answer;
  }

  const CAROL_MEMBER: Member = { userId: 'u3', email: 'carol@example.com', name: null, role: 'writer' };

  it('reads who has access and every list, spinning until they settle', async () => {
    await renderScreen();
    const rosterReads = jest.mocked(fetchMembers).mock.calls.length;
    const invitationReads = jest.mocked(fetchInvitations).mock.calls.length;
    const listReads = fullReads();
    const answer = holdTheNextRoster();

    const finish = await pull();

    expect(fetchMembers).toHaveBeenCalledTimes(rosterReads + 1);
    expect(fetchInvitations).toHaveBeenCalledTimes(invitationReads + 1);
    expect(fullReads()).toBe(listReads + 1);
    expect(refreshing()).toBe(true);

    await finish(() => answer({ members: [ALICE, BOB, CAROL_MEMBER], error: null }));

    expect(refreshing()).toBe(false);
    expect(screen.getByText('carol@example.com')).toBeOnTheScreen();
  });

  it('starts nothing on a second pull while the first is running', async () => {
    await renderScreen();
    const rosterReads = jest.mocked(fetchMembers).mock.calls.length;
    const answer = holdTheNextRoster();

    const finishFirst = await pull();
    const finishSecond = await pull();
    await finishSecond();

    expect(fetchMembers).toHaveBeenCalledTimes(rosterReads + 1);
    expect(refreshing()).toBe(true);

    await finishFirst(() => answer({ members: [ALICE, BOB], error: null }));
    expect(refreshing()).toBe(false);
    expect(fetchMembers).toHaveBeenCalledTimes(rosterReads + 1);
  });

  it('says so when the roster read fails, until a read lands', async () => {
    await renderScreen();

    const failing = holdTheNextRoster();
    await (await pull())(() => failing({ members: null, error: 'Failed to fetch' }));

    expect(screen.getByText('Failed to fetch')).toBeOnTheScreen();
    expect(screen.getByText('bob@example.com')).toBeOnTheScreen();
    expect(refreshing()).toBe(false);

    await (await pull())();

    expect(screen.queryByText('Failed to fetch')).not.toBeOnTheScreen();
  });

  it("says so when the lists' read fails", async () => {
    await renderScreen();
    jest.mocked(fetchLists).mockResolvedValue({ lists: null, next: null, error: 'Lists unreachable' });

    await (await pull())();

    expect(screen.getByText('Lists unreachable')).toBeOnTheScreen();
  });

  /** A read that lands takes away a read's failure, never a refused change's. */
  it('keeps a refusal through a pull that lands', async () => {
    jest
      .mocked(removeMember)
      .mockResolvedValue({ error: 'that person is not a member of this list', verdict: 'permanent' });
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Remove bob@example.com'));
    await fireEvent.press(screen.getByLabelText('Confirm remove bob@example.com'));
    await screen.findByText('that person is not a member of this list');

    await (await pull())();

    expect(screen.getByText('that person is not a member of this list')).toBeOnTheScreen();
  });
});
