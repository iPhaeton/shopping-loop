import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Card } from '../../../components/Card';
import { PillButton } from '../../../components/PillButton';
import { useStyles } from './styles';
import type { Props } from './types';

export function BlockedPersonCard({ person, unblocking, unblock }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const pending = unblocking.has(person.userId);
  const name = person.name;
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Avatar id={person.userId} name={person.name} />
        {/* Wraps, never cut: `set_name` has no upper bound. */}
        <Text style={styles.name}>{person.name}</Text>
        <PillButton
          label={t({
            comment:
              "VoiceOver only: the Unblock button beside a blocked person. {name} is a person's name as they typed it: never inflect it. Their gender is unknown.",
            message: `Unblock ${name}`,
          })}
          visibleLabel={
            pending
              ? t({ comment: 'The Unblock button while the unblock is being sent. Fits about 12 characters.', message: 'Unblocking…' })
              : t({
                  comment: 'Button (verb) beside a blocked person: lets their invitations through again. Fits about 12 characters.',
                  message: 'Unblock',
                })
          }
          disabled={pending}
          onPress={() => void unblock(person)}
        />
      </View>
    </Card>
  );
}
