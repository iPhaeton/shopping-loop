import { View } from 'react-native';

import { EntryBody } from './EntryBody';
import { useStyles } from './styles';
import type { Props } from './types';

export function Entry(props: Props) {
  const styles = useStyles();

  const body = <EntryBody {...props} />;

  return props.entry.dim ? <View style={styles.dim}>{body}</View> : body;
}
