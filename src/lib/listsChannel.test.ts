import { subscribeToChanges } from './listsChannel';
import { supabase } from './supabase';

/**
 * `./supabase` is mocked — the seam *below* the module under test, exactly as `listsApi.test.ts`
 * does it, because a module cannot be tested through a mock of itself.
 *
 * What is worth asserting here is the handful of strings and flags that decide whether anything
 * arrives at all: the topic has to be the one the `realtime.messages` policy checks, and the channel
 * has to be private or the server never evaluates that policy.
 */
jest.mock('./supabase', () => ({ supabase: { channel: jest.fn(), removeChannel: jest.fn() } }));

const USER = '8f6eade4-32d0-4dc7-8b8d-109547f2bfaf';

/** Stands in for the channel builder: `.channel(...).on(...).subscribe(...)`. */
function stubChannel() {
  const on = jest.fn();
  const subscribe = jest.fn();
  const channel = { on, subscribe };

  // Both links return the channel, because the module chains them.
  on.mockReturnValue(channel);
  subscribe.mockReturnValue(channel);
  jest.mocked(supabase.channel).mockReturnValue(channel as unknown as ReturnType<typeof supabase.channel>);

  return channel;
}

/** The broadcast handler the module registered for `event`, as Realtime would call it. */
function deliver(channel: ReturnType<typeof stubChannel>, payload?: unknown, event = 'list/changed') {
  const call = channel.on.mock.calls.find(([, filter]) => (filter as { event: string }).event === event);
  const handler = call?.[2] as (message: unknown) => void;
  handler({ event, payload });
}

/** The status callback the module passed to `subscribe`. */
function report(channel: ReturnType<typeof stubChannel>, status: string) {
  const callback = channel.subscribe.mock.calls[0][0] as (status: string) => void;
  callback(status);
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('joins the private inbox topic for the account', async () => {
  const channel = stubChannel();

  subscribeToChanges(USER, jest.fn(), jest.fn(), jest.fn());

  expect(supabase.channel).toHaveBeenCalledWith(`user:${USER}`, { config: { private: true } });
  expect(channel.on).toHaveBeenCalledWith('broadcast', { event: 'list/changed' }, expect.any(Function));
});

/** One topic, one channel: the notifications event rides on the same subscription (task 28). */
it('listens for notification changes on the same channel', async () => {
  const channel = stubChannel();

  subscribeToChanges(USER, jest.fn(), jest.fn(), jest.fn());

  expect(supabase.channel).toHaveBeenCalledTimes(1);
  expect(channel.on).toHaveBeenCalledWith(
    'broadcast',
    { event: 'notifications/changed' },
    expect.any(Function)
  );
});

it('hands a notifications nudge to its own handler, and not to the lists one', async () => {
  const channel = stubChannel();
  const onChange = jest.fn();
  const onNotifications = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), onNotifications);
  deliver(channel, { source: 'notifications', op: 'INSERT' }, 'notifications/changed');

  expect(onNotifications).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

it('hands a list nudge to its own handler, and not to the notifications one', async () => {
  const channel = stubChannel();
  const onChange = jest.fn();
  const onNotifications = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), onNotifications);
  deliver(channel, { listId: 'l1' });

  expect(onChange).toHaveBeenCalledWith('l1', undefined);
  expect(onNotifications).not.toHaveBeenCalled();
});

it('decodes the list id from the payload', async () => {
  const channel = stubChannel();
  const onChange = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), jest.fn());
  deliver(channel, { listId: 'l1', source: 'lists', op: 'UPDATE' });

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith('l1', undefined);
});

/** Task 48: a change to `items` names the row too, so the caller can re-read that row alone. */
it('decodes the item id beside the list id', async () => {
  const channel = stubChannel();
  const onChange = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), jest.fn());
  deliver(channel, { listId: 'l1', itemId: 'i1', source: 'items', op: 'UPDATE' });

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith('l1', 'i1');
});

/** An unusable item id leaves the list's own nudge standing: the caller re-reads the whole list. */
it.each([
  ['a null itemId', { listId: 'l1', itemId: null }],
  ['a non-string itemId', { listId: 'l1', itemId: 42 }],
])('drops the item id for %s, and keeps the list', async (_name, payload) => {
  const channel = stubChannel();
  const onChange = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), jest.fn());
  deliver(channel, payload);

  expect(onChange).toHaveBeenCalledWith('l1', undefined);
});

/** A row means nothing without its list, so with no usable list id the item id goes too. */
it.each([
  ['a missing listId', { itemId: 'i1' }],
  ['a non-string listId', { listId: 42, itemId: 'i1' }],
])('drops the item id for %s', async (_name, payload) => {
  const channel = stubChannel();
  const onChange = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), jest.fn());
  deliver(channel, payload);

  expect(onChange).toHaveBeenCalledWith(undefined, undefined);
});

/** A payload with no usable list id must not be mistaken for one naming an empty string or `null`. */
it.each([
  ['no payload at all', undefined],
  ['a missing listId', {}],
  ['a null listId', { listId: null }],
  ['a non-string listId', { listId: 42 }],
])('reports no list id for %s', async (_name, payload) => {
  const channel = stubChannel();
  const onChange = jest.fn();

  subscribeToChanges(USER, onChange, jest.fn(), jest.fn());
  deliver(channel, payload);

  expect(onChange).toHaveBeenCalledWith(undefined, undefined);
});

/** The initial connect needs no repair — the caller's own mount fetch already has current truth. */
it('does not treat the first connection as a resubscribe', async () => {
  const channel = stubChannel();
  const onResubscribe = jest.fn();

  subscribeToChanges(USER, jest.fn(), onResubscribe, jest.fn());

  report(channel, 'CLOSED');
  report(channel, 'CHANNEL_ERROR');
  report(channel, 'SUBSCRIBED');
  expect(onResubscribe).not.toHaveBeenCalled();
});

/** A resubscribe is the repair for at-most-once delivery, so it is its own callback. */
it('reports a reconnect, and nothing else', async () => {
  const channel = stubChannel();
  const onResubscribe = jest.fn();

  subscribeToChanges(USER, jest.fn(), onResubscribe, jest.fn());

  report(channel, 'SUBSCRIBED');
  expect(onResubscribe).not.toHaveBeenCalled();

  report(channel, 'CLOSED');
  report(channel, 'SUBSCRIBED');
  expect(onResubscribe).toHaveBeenCalledTimes(1);
});

it('closes the channel when its caller is done with it', async () => {
  const channel = stubChannel();

  subscribeToChanges(USER, jest.fn(), jest.fn(), jest.fn())();

  expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
});
