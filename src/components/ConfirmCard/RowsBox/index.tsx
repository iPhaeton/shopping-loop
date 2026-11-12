import { useEffect, useRef } from 'react';
import { ScrollView } from 'react-native';

import { RowsGroup } from '../RowsGroup';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A card's rows (task 36 step 7c): the items a delete bins, the titles an add writes, a rename's pairs.
 * Every row is here — nothing hides behind "and 9 more" — in a box that scrolls on its own past about
 * eight rows (the owner's pick over the card growing with them), so Cancel and the confirm stay right
 * under it. It sits inside the conversation's own scroll view, and shows its scroll bar once when the
 * card appears, so a box that holds more reads as one. Items from several lists come in one group per
 * list (`RowsGroup`).
 */
export function RowsBox({ groups }: Props) {
  const styles = useStyles();
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    scroll.current?.flashScrollIndicators();
  }, []);

  return (
    <ScrollView ref={scroll} style={styles.box} contentContainerStyle={styles.content} nestedScrollEnabled>
      {groups.map((group) => (
        <RowsGroup key={group.key} group={group} />
      ))}
    </ScrollView>
  );
}
