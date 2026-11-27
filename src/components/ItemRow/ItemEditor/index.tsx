import { useLingui } from '@lingui/react/macro';
import { TextInput, View } from 'react-native';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { AddBar } from '../../AddBar';
import { useStyles } from './styles';
import type { Props } from './types';
import { useItemEditor } from './useItemEditor';

/**
 * The pencil's editor, in place of the row (task 49 step 2): today's rename bar — the title, Cancel
 * and Save, where they always were — and the note field under it. Save stays in the bar because a
 * row of buttons under the field would not fit above the keyboard. Return in the title field saves,
 * as before; in the note field it starts a new line.
 */
export function ItemEditor({ item, color, titleMaxLength, noteMaxLength, onRename, onSetNote, onClose }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors, scheme } = useTheme();
  const { note, setNote, height, onContentSizeChange, submit } = useItemEditor({ item, onRename, onSetNote, onClose });

  return (
    <View style={[styles.editor, { backgroundColor: color }]}>
      <AddBar
        placeholder={t({ comment: 'Placeholder of the field that renames an item on a shopping list.', message: 'Item name' })}
        buttonLabel={t({
          comment: 'Button beside a name being edited: saves the new name. Fits about 10 characters.',
          message: 'Save',
        })}
        initialValue={item.title}
        maxLength={titleMaxLength}
        autoFocus
        onCancel={onClose}
        onSubmit={submit}
      />
      <TextInput
        style={[styles.field, height !== undefined && { height }]}
        value={note}
        onChangeText={setNote}
        multiline
        placeholder={t({
          comment: "Placeholder of the field under an item's name, in the editor the pencil opens, where the person types a free-text note about the item (a brand, a size, where to find it).",
          message: 'Add a note',
        })}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={t({
          comment: "VoiceOver only: the name of the field under an item's name, in the editor the pencil opens, where the person types a free-text note about the item.",
          message: 'Note',
        })}
        keyboardAppearance={scheme}
        selectionColor={colors.primary}
        maxLength={noteMaxLength}
        onContentSizeChange={onContentSizeChange}
      />
    </View>
  );
}
