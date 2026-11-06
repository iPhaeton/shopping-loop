import { View } from 'react-native';

import { SortButton } from './SortButton';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The sort, one toggle button per key, **left to right in priority order** — the leftmost lit button
 * decides first (List detail `To Do` · `A–Z` · `Date`, Lists `A–Z` · `Date`). A tap moves that key
 * on (`nextSort`): `To Do` and `A–Z` cycle off → on → reversed → off, `Date` only flips its arrow and
 * is always lit.
 *
 * Equal widths, so a face that changes (`A–Z` → `Z–A`) never moves its neighbours. Lit is the
 * `primary` fill; off is the field's `surface`, under the search field it belongs with.
 */
export function SortButtons({ sort, keys, onPress }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      {keys.map((key) => (
        <SortButton key={key} sortKey={key} sort={sort} onPress={onPress} />
      ))}
    </View>
  );
}
