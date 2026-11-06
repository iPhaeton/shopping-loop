import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { PillButton } from '../PillButton';
import { useStyles } from './styles';
import type { Props } from './types';

/** Cancel and the one destructive step, under the sentence saying what that step costs. */
export function DangerConfirm({ sentence, label, visibleLabel, pending, onConfirm, onCancel }: Props) {
  const styles = useStyles();
  const { t } = useLingui();

  return (
    <View style={styles.confirm}>
      <Text style={styles.confirmText}>{sentence}</Text>
      <View style={styles.confirmActions}>
        <PillButton
          label={t({
            comment:
              'Button (verb): closes the confirm or editor without doing anything. Fits about 12 characters, half of a row of two buttons.',
            message: 'Cancel',
          })}
          size="md"
          disabled={pending}
          onPress={onCancel}
          style={styles.half}
        />
        {/* The label stays fixed while the visible text toggles during the request, same
            convention as AccountScreen's "Sign out of all devices" confirm. */}
        <PillButton
          label={label}
          visibleLabel={visibleLabel}
          variant="danger"
          size="md"
          disabled={pending}
          onPress={onConfirm}
          style={styles.half}
        />
      </View>
    </View>
  );
}
