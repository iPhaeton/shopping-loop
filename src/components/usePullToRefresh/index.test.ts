import { act, renderHook } from '@testing-library/react-native';

import { usePullToRefresh } from './index';

/** A read held until the test lets it go, either way. */
function heldRead() {
  let land = () => {};
  let fail = (_error: Error) => {};
  const promise = new Promise<void>((resolve, reject) => {
    land = resolve;
    fail = reject;
  });
  return { read: jest.fn(() => promise), land, fail };
}

it('spins from the pull until the read settles', async () => {
  const { read, land } = heldRead();
  const { result } = await renderHook(() => usePullToRefresh(read));
  expect(result.current.refreshing).toBe(false);

  let pulled: Promise<void> = Promise.resolve();
  await act(async () => {
    pulled = result.current.onRefresh();
  });
  expect(result.current.refreshing).toBe(true);

  await act(async () => {
    land();
    await pulled;
  });
  expect(result.current.refreshing).toBe(false);
});

it('starts nothing on a pull while one is running', async () => {
  const { read, land } = heldRead();
  const { result } = await renderHook(() => usePullToRefresh(read));

  let first: Promise<void> = Promise.resolve();
  await act(async () => {
    first = result.current.onRefresh();
  });
  await act(async () => {
    await result.current.onRefresh();
  });
  expect(read).toHaveBeenCalledTimes(1);

  await act(async () => {
    land();
    await first;
  });
});

/** A read that throws still ends the spinner, and the next pull reads again. */
it('stops spinning when the read throws, and takes the next pull', async () => {
  const { read, fail } = heldRead();
  const { result } = await renderHook(() => usePullToRefresh(read));

  let pulled: Promise<void> = Promise.resolve();
  await act(async () => {
    pulled = result.current.onRefresh();
  });
  await act(async () => {
    fail(new Error('boom'));
    await pulled.catch(() => {});
  });
  expect(result.current.refreshing).toBe(false);

  read.mockResolvedValueOnce(undefined);
  await act(async () => {
    await result.current.onRefresh();
  });
  expect(read).toHaveBeenCalledTimes(2);
});
