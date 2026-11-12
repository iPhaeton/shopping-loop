import { Text, View } from 'react-native';

import { BoxRow } from '../BoxRow';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * One group of a card's box (task 36 step 7c): its rows, and, when the items come from several lists,
 * the name of the list they are on above them, one line cut with `…`. VoiceOver reads that name as a
 * heading, so it says which list the items under it are on.
 */
export function RowsGroup({ group }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.group}>
      {group.heading !== null ? (
        <Text accessibilityRole="header" numberOfLines={1} style={styles.heading}>
          {group.heading}
        </Text>
      ) : null}
      <View style={group.rows.some((row) => row.from !== null) ? styles.pairs : styles.bullets}>
        {group.rows.map((row) => (
          <BoxRow key={row.key} row={row} />
        ))}
      </View>
    </View>
  );
}
