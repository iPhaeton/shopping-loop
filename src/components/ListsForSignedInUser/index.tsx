import { ChatProvider } from '../../state/ChatContext';
import { ListsProvider } from '../../state/ListsContext';
import { NotificationsProvider } from '../../state/NotificationsContext';
import { useSession } from '../../state/SessionContext/useSession';
import type { Props } from './types';

/**
 * The list provider exists only while somebody is signed in. That is what lets it fetch on mount
 * without consulting the session, and what discards one account's lists on sign-out: the provider
 * unmounts and its state goes with it. `key` covers the case of a different account signing in
 * without the first provider ever unmounting.
 *
 * The same id also goes in as a prop, because the outbox and the cached rows are stored per user
 * and two accounts share one device's disk.
 *
 * The unread count lives inside it for the same reason, and hears the database through its channel.
 * So does the AI assistant's conversation (task 36): it reads both, and a sign-out ends it (D7).
 */
export function ListsForSignedInUser({ children }: Props) {
  const { state, signOut } = useSession();

  if (state.status !== 'signedIn') return <>{children}</>;

  const userId = state.session.user.id;
  return (
    <ListsProvider key={userId} userId={userId} onSessionRevoked={() => void signOut('revoked')}>
      <NotificationsProvider>
        <ChatProvider>{children}</ChatProvider>
      </NotificationsProvider>
    </ListsProvider>
  );
}
