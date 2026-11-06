import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { PillButton } from '../../../components/PillButton';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

/** A new chat's card: what the assistant is, and requests to start from. A tap fills the composer. */
export function Intro({ onPick }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { t } = useLingui();
  // The comment is written out in each: Lingui reads it as a literal.
  const examples = [
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: 'Add milk and eggs to my list',
    }),
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: "What's still left to buy?",
    }),
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: 'Share a list with a friend',
    }),
    t({
      comment:
        'An example request to the AI assistant, on a new chat: tapping it puts it in the box to edit and send. Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person.',
      message: 'Switch to the night theme',
    }),
  ];

  return (
    <Card style={styles.intro}>
      <Text style={parentStyles.replyText}>
        {t({
          comment:
            'The first card of a new AI assistant chat: what it is and what it can do. It says it is an AI and can be wrong; never give it a name or a gender.',
          message:
            "I'm an AI assistant for your lists. I can add, tick off and remove items, make and share lists, and change settings, all from a message. I can get things wrong, so check what I've done.",
        })}
      </Text>
      <Text style={styles.tryAsking}>
        {t({ comment: 'A small heading on a new AI assistant chat, above example requests to tap.', message: 'Try asking' })}
      </Text>
      <View style={styles.examples}>
        {examples.map((example) => (
          <PillButton key={example} label={example} onPress={() => onPick(example)} />
        ))}
      </View>
    </Card>
  );
}
