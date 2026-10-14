import { supabase } from './supabase';
import { saveUserMetadata } from './userMetadata';

jest.mock('./supabase', () => ({ supabase: { auth: { updateUser: jest.fn() } } }));

const updateUser = jest.mocked(supabase.auth.updateUser);

/** A reply held until the test releases it, so two writes can be caught in flight. */
function held() {
  let release: (value: { error: { message: string } | null }) => void = () => {};
  const reply = new Promise((resolve) => {
    release = resolve;
  });
  return { reply, release };
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('sends a second write only once the first has answered', async () => {
  const first = held();
  updateUser.mockReturnValueOnce(first.reply as never).mockResolvedValueOnce({ error: null } as never);

  const saving = Promise.all([saveUserMetadata({ full_name: 'Maya' }), saveUserMetadata({ locale: 'de' })]);
  await Promise.resolve();
  await Promise.resolve();

  expect(updateUser.mock.calls).toEqual([[{ data: { full_name: 'Maya' } }]]);

  first.release({ error: null });
  await saving;

  expect(updateUser.mock.calls).toEqual([[{ data: { full_name: 'Maya' } }], [{ data: { locale: 'de' } }]]);
});

it('still sends the next write after one fails', async () => {
  updateUser.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ error: null } as never);

  await expect(saveUserMetadata({ full_name: 'Maya' })).rejects.toThrow('network');
  await saveUserMetadata({ locale: 'de' });

  expect(updateUser).toHaveBeenLastCalledWith({ data: { locale: 'de' } });
});
