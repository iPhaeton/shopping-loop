import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { messages as de } from '../locales/de/messages';
import { messages as en } from '../locales/en/messages';
import { messages as pseudo } from '../locales/pseudo/messages';
import { fetchProfile } from '../lib/profileApi';
import { supabase } from '../lib/supabase';
import { SessionProvider } from './SessionContext';
import { useSession } from './SessionContext/useSession';
import { useAccountLocale } from './useAccountLocale';

/**
 * The language the sign-in code email is written in, as the app saves it: in the code request for a
 * new address, and on the account for a session. `../lib/supabase` is mocked at the module boundary,
 * as in `SessionContext.test.tsx`, whose setup this follows. The tree sits under a real
 * `I18nProvider`, so a switch re-renders it as it does in the app.
 */
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signInWithOtp: jest.fn(),
      updateUser: jest.fn(),
    },
  },
}));
jest.mock('../lib/googleSignIn', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('../lib/appleSignIn', () => ({ signInWithApple: jest.fn() }));
jest.mock('../lib/profileApi', () => ({
  fetchProfile: jest.fn(),
  setName: jest.fn(),
  deleteAccount: jest.fn(),
  deleteAccountWithApple: jest.fn(),
}));

const auth = supabase.auth as unknown as {
  getSession: jest.Mock;
  onAuthStateChange: jest.Mock;
  signInWithOtp: jest.Mock;
  updateUser: jest.Mock;
};

let emitAuthChange: (session: unknown, event: string) => void;

i18n.load({ de, pseudo });

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  i18n.activate('en');

  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.onAuthStateChange.mockImplementation((callback: (event: string, session: unknown) => void) => {
    emitAuthChange = (session, event) => callback(event, session);
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  auth.signInWithOtp.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({ data: { user: null }, error: null });
  jest.mocked(fetchProfile).mockResolvedValue({ name: 'Alice', error: null });
});

afterAll(() => {
  i18n.loadAndActivate({ locale: 'en', messages: en });
});

function Probe() {
  useAccountLocale();
  const { state, requestCode } = useSession();
  return (
    <>
      <Text>{`status: ${state.status}`}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Request code"
        onPress={() => {
          void requestCode(' shopper@example.com ');
        }}>
        <Text>Request code</Text>
      </Pressable>
    </>
  );
}

async function renderProbe() {
  await render(
    <I18nProvider i18n={i18n}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </I18nProvider>
  );
}

/** A session restored at launch, its account holding `metadata`. */
async function restore(metadata: Record<string, unknown> = {}) {
  auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1', user_metadata: metadata } } } });
  await renderProbe();
  await screen.findByText('status: signedIn');
  // Lets a write the effect queued reach `updateUser`, which runs a microtask behind the queue.
  await act(async () => {});
}

const switchTo = (locale: string) => act(async () => i18n.activate(locale));

describe('a code request', () => {
  it('carries the active catalog, so a new account is created in the app’s language', async () => {
    await renderProbe();
    await screen.findByText('status: signedOut');

    await fireEvent.press(screen.getByLabelText('Request code'));
    await switchTo('de');
    await fireEvent.press(screen.getByLabelText('Request code'));

    expect(auth.signInWithOtp.mock.calls).toEqual([
      [{ email: 'shopper@example.com', options: { shouldCreateUser: true, data: { locale: 'en' } } }],
      [{ email: 'shopper@example.com', options: { shouldCreateUser: true, data: { locale: 'de' } } }],
    ]);
  });

  it('carries no language from the pseudo-locale, which is not one the email has', async () => {
    await renderProbe();
    await screen.findByText('status: signedOut');
    await switchTo('pseudo');

    await fireEvent.press(screen.getByLabelText('Request code'));

    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'shopper@example.com',
      options: { shouldCreateUser: true },
    });
  });
});

describe('a session', () => {
  it('saves the active catalog on an account that has none', async () => {
    await restore({ full_name: 'Maya Lindqvist' });

    expect(auth.updateUser.mock.calls).toEqual([[{ data: { locale: 'en' } }]]);
  });

  it('writes nothing when the account already holds the active catalog', async () => {
    await restore({ locale: 'en' });

    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('replaces a different saved language', async () => {
    await restore({ locale: 'pl' });

    expect(auth.updateUser.mock.calls).toEqual([[{ data: { locale: 'en' } }]]);
  });

  it('saves again when the language changes while signed in', async () => {
    await restore({ locale: 'en' });

    await switchTo('de');

    await waitFor(() => expect(auth.updateUser.mock.calls).toEqual([[{ data: { locale: 'de' } }]]));
  });

  it('saves nothing while the pseudo-locale is showing', async () => {
    await restore({ locale: 'en' });

    await switchTo('pseudo');
    await act(async () => {});

    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('saves for a live sign-in too, while the name gate is still deciding', async () => {
    jest.mocked(fetchProfile).mockReturnValue(new Promise(() => {}));
    await renderProbe();
    await screen.findByText('status: signedOut');

    await act(async () => emitAuthChange({ user: { id: 'u1', user_metadata: {} } }, 'SIGNED_IN'));

    expect(screen.getByText('status: nameRequired')).toBeOnTheScreen();
    expect(auth.updateUser.mock.calls).toEqual([[{ data: { locale: 'en' } }]]);
  });

  it('does not retry a failed write within the session: a token refresh changes nothing', async () => {
    auth.updateUser.mockResolvedValue({ data: { user: null }, error: { message: 'offline' } });
    await restore({});

    await act(async () => emitAuthChange({ user: { id: 'u1', user_metadata: {} } }, 'TOKEN_REFRESHED'));
    await act(async () => {});

    expect(auth.updateUser).toHaveBeenCalledTimes(1);
    expect(screen.getByText('status: signedIn')).toBeOnTheScreen();
  });

  it('keeps the signed-in state through the USER_UPDATED a write sends back, and writes no more', async () => {
    await restore({ full_name: 'Maya Lindqvist' });

    await act(async () =>
      emitAuthChange({ user: { id: 'u1', user_metadata: { full_name: 'Maya Lindqvist', locale: 'en' } } }, 'USER_UPDATED')
    );
    await act(async () => {});

    expect(screen.getByText('status: signedIn')).toBeOnTheScreen();
    expect(auth.updateUser).toHaveBeenCalledTimes(1);
  });
});
