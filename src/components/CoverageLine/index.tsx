import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { PillButton } from '../PillButton';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A quiet line under the search slot, on the sky: how much of a stream the results cover while it
 * is being completed, or could not be — with `Try again` when a page failed. List detail's
 * read-only sentence borrows the same style, below it.
 *
 * Up to two lines; `Try again` keeps its width at the right.
 */
export function CoverageLine({ text, onRetry }: Props) {
  const styles = useStyles();
  const { t } = useLingui();

  return (
    <View style={styles.row}>
      <Text style={styles.text}>{text}</Text>
      {onRetry ? <PillButton
          label={t({
            comment: 'Button beside a line saying some lists or items could not load: loads them again. Fits about 10 characters.',
            message: 'Try again',
          })}
          onPress={onRetry}
        /> : null}
    </View>
  );
}
