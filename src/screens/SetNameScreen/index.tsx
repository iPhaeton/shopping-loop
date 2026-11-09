import { Trans, useLingui } from '@lingui/react/macro';
import { Text } from 'react-native';

import { AuthFrame } from '../../components/AuthFrame';
import { ErrorBanner } from '../../components/ErrorBanner';
import { PillButton } from '../../components/PillButton';
import { TextField } from '../../components/TextField';
import { MAX_NAME_LENGTH } from '../../lib/limits/constants';
import type { SetNameScreenProps } from '../../navigation/types';
import { useStyles } from './styles';
import { useSetNameScreen } from './useSetNameScreen';

/**
 * The gate a signed-in account with no confirmed name is routed to — see `AuthState`'s
 * `nameRequired` case and `screensFor` in `RootNavigator`. Same shape as `SignInScreen` — the same
 * `AuthFrame` card, the land and the rising sun behind it — and takes `_props` unused because
 * `RootNavigator` swaps this screen away on its own once `setName` succeeds.
 */
export function SetNameScreen(_props: SetNameScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { session, name, error, canSubmit, editName, submit } = useSetNameScreen();

  if (!session) return null; // unreachable: RootNavigator only mounts this screen in `nameRequired`

  return (
    <AuthFrame>
      <Text style={styles.title}>
        <Trans comment="Title of the screen where a new account chooses the name other people see. Not a list's name.">
          Pick a name
        </Trans>
      </Text>
      <Text style={styles.hint}>
        <Trans comment="Unique: no two accounts can have the same name.">
          Other people in your lists will see this. It has to be unique.
        </Trans>
      </Text>

      {error ? <ErrorBanner message={error} style={styles.error} /> : null}

      <TextField
        style={styles.field}
        value={name}
        onChangeText={editName}
        placeholder={t({ comment: 'Placeholder and label of the field holding the name other people see for this account.', message: 'Your name' })}
        accessibilityLabel={t({ comment: 'Placeholder and label of the field holding the name other people see for this account.', message: 'Your name' })}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_NAME_LENGTH}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />

      <PillButton
        label={t({ comment: 'Button under the name field: saves the name and goes on into the app. A full-width button.', message: 'Continue' })}
        variant="filled"
        size="lg"
        disabled={!canSubmit}
        onPress={() => void submit()}
        style={styles.action}
      />
    </AuthFrame>
  );
}
