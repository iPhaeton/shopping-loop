import { t } from '@lingui/core/macro';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { assistantName } from '../../components/assistantName';
import { chatAvailable } from '../../lib/supabaseTarget';
import { AccountScreen } from '../../screens/AccountScreen';
import { BlockedPeopleScreen } from '../../screens/BlockedPeopleScreen';
import { ChatScreen } from '../../screens/ChatScreen';
import { ListDetailScreen } from '../../screens/ListDetailScreen';
import { ListsScreen } from '../../screens/ListsScreen';
import { NotificationsScreen } from '../../screens/NotificationsScreen';
import { SetNameScreen } from '../../screens/SetNameScreen';
import { SharingScreen } from '../../screens/SharingScreen';
import { SignInScreen } from '../../screens/SignInScreen';
import type { AuthState } from '../../state/SessionContext/types';
import type { RootStackParamList } from '../types';

/**
 * The app's one stack. It sits here, not in `index.tsx`, because `screensFor`'s screens belong to it
 * and a `utils` file never imports its `index`.
 */
export const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * A `switch` on the union rather than `session ? app : signIn`, so a further state — a biometric
 * `locked`, say — is one new case here instead of an edit to every branch point in the app.
 */
export function screensFor(state: Exclude<AuthState, { status: 'loading' }>) {
  switch (state.status) {
    case 'signedOut':
      return (
        <Stack.Screen
          name="SignIn"
          component={SignInScreen}
          options={{ title: 'ShoppingLoop', headerShown: false }}
        />
      );
    case 'nameRequired':
      return (
        <Stack.Screen
          name="SetName"
          component={SetNameScreen}
          options={{
            title: t({ comment: "The browser tab's title on web while a new account picks the name other people see.", message: 'Choose a name' }),
            headerShown: false,
          }}
        />
      );
    case 'signedIn':
      return (
        <>
          {/*
            No native header on any screen: each draws its own — Lists its title row and round
            buttons, the others a round Back and a serif title. `title` stays for the web page title.
            Back still works without the native button: the edge swipe on iOS and the hardware back
            on Android belong to the stack, not the header.
          */}
          <Stack.Screen
            name="Lists"
            component={ListsScreen}
            options={{
              title: t({ comment: "Title (heading) of the app's main screen, which shows every list of the person's. Set large beside three round buttons: fits about 10 characters (9 in Cyrillic), so a plain 'Lists' is fine where 'My Lists' runs longer.", message: 'My Lists' }),
              headerShown: false,
            }}
          />
          {/*
            `ListDetail`'s title comes from the screen, through `setOptions`. `getId` makes each list
            its own route: the assistant's `open_screen` navigates with `pop: true` back to a screen
            already in the stack, and without an id that would be any list's screen, handed another
            list's `listId`. Only a screen for the same list is gone back to; another is pushed.
          */}
          <Stack.Screen
            name="ListDetail"
            component={ListDetailScreen}
            getId={({ params }) => params.listId}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Sharing"
            component={SharingScreen}
            getId={({ params }) => params.listId}
            options={{
              title: t({
                comment: 'Title (heading) of the screen that shows who has access to a list, and lets an owner invite people.',
                message: 'Sharing',
              }),
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="Account"
            component={AccountScreen}
            options={{
              title: t({ comment: "The Account screen's title, and the label of the button that opens it.", message: 'Account' }),
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{
              title: t({
                comment: 'The Notifications screen: its title, and the label of the bell button that opens it.',
                message: 'Notifications',
              }),
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="BlockedPeople"
            component={BlockedPeopleScreen}
            options={{
              title: t({
                comment: "The Blocked people screen: its title, and the buttons that open it from Account and Notifications. Fits about 15 characters (13 in Cyrillic): the screen's title is set large.",
                message: 'Blocked people',
              }),
              headerShown: false,
            }}
          />
          {/* The AI assistant (task 36), on the local stack and staging only (D8). */}
          {chatAvailable() ? (
            <Stack.Screen
              name="Chat"
              component={ChatScreen}
              options={{
                title: assistantName(),
                headerShown: false,
              }}
            />
          ) : null}
        </>
      );
  }
}
