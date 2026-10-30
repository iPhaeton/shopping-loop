import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  /** Only mounted while signed out — see `screensFor` in RootNavigator. */
  SignIn: undefined;
  /** Only mounted while the signed-in account has no confirmed name yet — see `screensFor` in
   * RootNavigator. Blocking: the only way off this screen is submitting a name. */
  SetName: undefined;
  /** `showDeleted` opens the bin: the assistant's `open_screen` (task 36) sets it. */
  Lists: { showDeleted?: boolean } | undefined;
  ListDetail: { listId: string; showDeleted?: boolean };
  /** Who else has access. Reachable by every member, not only by an owner. */
  Sharing: { listId: string };
  Account: undefined;
  /** Invitations to you and answers to yours (task 28), paged newest first. */
  Notifications: undefined;
  /** Who this account blocked (task 28), paged newest block first. */
  BlockedPeople: undefined;
  /** The AI assistant (task 36). `listId` is the list the chat was opened from, for its context. */
  Chat: { listId?: string } | undefined;
};

export type SignInScreenProps = NativeStackScreenProps<RootStackParamList, 'SignIn'>;
export type SetNameScreenProps = NativeStackScreenProps<RootStackParamList, 'SetName'>;
export type ListsScreenProps = NativeStackScreenProps<RootStackParamList, 'Lists'>;
export type ListDetailScreenProps = NativeStackScreenProps<RootStackParamList, 'ListDetail'>;
export type SharingScreenProps = NativeStackScreenProps<RootStackParamList, 'Sharing'>;
export type AccountScreenProps = NativeStackScreenProps<RootStackParamList, 'Account'>;
export type NotificationsScreenProps = NativeStackScreenProps<RootStackParamList, 'Notifications'>;
export type BlockedPeopleScreenProps = NativeStackScreenProps<RootStackParamList, 'BlockedPeople'>;
export type ChatScreenProps = NativeStackScreenProps<RootStackParamList, 'Chat'>;
