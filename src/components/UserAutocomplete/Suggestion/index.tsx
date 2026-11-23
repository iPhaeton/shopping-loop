import { useLingui } from '@lingui/react/macro';
import { Pressable, Text } from 'react-native';

import { Avatar } from '../../Avatar';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

export function Suggestion({ user, divided, disabled, onSelect }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { t } = useLingui();
  const name = user.name;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t({
        comment:
          "VoiceOver only: a suggested person under the invite field; tapping picks them. {name} is a person's name as they typed it: never inflect it. Their gender is unknown.",
        message: `Invite ${name}`,
      })}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onSelect({ kind: 'person', ...user })}
      style={({ pressed }) => [
        styles.suggestion,
        divided && styles.suggestionDivider,
        pressed && parentStyles.pressed,
      ]}>
      <Avatar id={user.userId} name={name} size={30} />
      <Text style={[parentStyles.suggestionText, styles.name]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}
