import { useLingui } from '@lingui/react/macro';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { bandAt } from '../../state/bands';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { CheckIcon, PencilIcon, RestoreIcon, TrashIcon } from '../icons';
import { IconButton } from '../IconButton';
import { ItemEditor } from './ItemEditor';
import { ItemNote } from './ItemNote';
import { useStyles } from './styles';
import type { Props } from './types';
import { useItemRow } from './useItemRow';

/**
 * One item on its own band of color — the same ramp as a `ListRow` on Lists, through `bandAt`, but
 * flat: rows meet in straight lines, not `Band`'s waves, and the one wavy edge on the screen is
 * `Hillside`'s hill above the first row. Every mark on it — title, note, ring, tick, glyphs — is in
 * the band's `ink`, which `bandAt` picks to clear AA on that band; no fixed color could, as the Day
 * ramp runs from pale to darker than the text and the ink flips from dark to light partway down.
 * Memoised, with callbacks taking the item's id, so the screen hands every row the same functions
 * and a tick on one row re-renders that row alone.
 */
export const ItemRow = memo(function ItemRow({
  item,
  index,
  editable = true,
  expanded,
  onToggle,
  onToggleNote,
  onRename,
  onSetNote,
  onSetDeleted,
  onEditing,
  titleMaxLength,
  noteMaxLength,
}: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const band = bandAt(colors, index);
  const itemName = item.title;

  // `doneAt` records when the item was checked off; nothing here shows the time, only the fact.
  const done = item.doneAt !== null;

  // In the bin, and only on screen because "Show deleted" switched the screen to it. It is a real row
  // still — the database keeps it for thirty days — so it stays readable rather than being greyed
  // into illegibility, and the checkbox stops working because there is nothing to check off.
  const deleted = item.deletedAt !== null;

  const { editing, setEditing, tapHeight, measureTap } = useItemRow({ item, onEditing });

  if (editing) {
    return (
      <ItemEditor
        item={item}
        color={band.color}
        titleMaxLength={titleMaxLength}
        noteMaxLength={noteMaxLength}
        onRename={onRename}
        onSetNote={onSetNote}
        onClose={() => setEditing(false)}
      />
    );
  }

  const inactive = !editable || deleted;
  const noted = item.note !== null;

  const checkbox = (
    <Pressable
      // Still a checkbox when read-only, and still labelled: the checked state is information a
      // reader wants. Only `disabled` changes, following `AddBar`'s precedent.
      accessibilityRole="checkbox"
      // `|| deleted` belongs in the state and not only on the prop below: on web the `disabled`
      // prop becomes `aria-disabled` and tells the truth by itself, but on native this object is
      // the whole signal, and a screen reader would otherwise offer to check off a binned row.
      accessibilityState={{ checked: done, disabled: !editable || deleted }}
      accessibilityLabel={item.title}
      accessibilityHint={
        editable
          ? done
            ? t({ comment: 'VoiceOver only: the hint on a ticked item, saying what a tap does.', message: 'Marks this item as not done' })
            : t({ comment: 'VoiceOver only: the hint on an unticked item, saying what a tap does.', message: 'Marks this item as done' })
          : undefined
      }
      disabled={inactive}
      onPress={() => onToggle(item.id)}
      onLayout={noted ? measureTap : undefined}
      style={({ pressed }) => [noted ? styles.tapNoted : styles.tap, pressed && !inactive && styles.pressed]}>
      {/* Checked, the ring fills with the ink and the tick is cut out in the band's own color. */}
      <View
        style={[
          styles.checkbox,
          { borderColor: band.ink },
          done && { backgroundColor: band.ink },
          inactive && styles.checkboxInactive,
        ]}>
        {done ? <CheckIcon color={band.color} size={14} /> : null}
      </View>
      <Text style={[styles.title, { color: band.ink }, done && styles.titleDone]} numberOfLines={2}>
        {item.title}
      </Text>
    </Pressable>
  );

  const actions = (
    <>
      {/* A binned row gets no editor, for the reason its checkbox is disabled — a rename would come
          straight back `target_deleted`, and Restore is the one thing to offer it. No tag says it
          is deleted: the bin view shows nothing else. */}
      {onRename && !deleted ? (
        <IconButton
          label={t({
            comment:
              "VoiceOver only: the pencil button on an item, which opens the editor for the item's name and its note. {itemName} is an item's name as the person typed it: never inflect it.",
            message: `Edit ${itemName}`,
          })}
          fill={band.iconFill}
          onPress={() => setEditing(true)}>
          <PencilIcon color={band.ink} size={16} />
        </IconButton>
      ) : null}

      {onSetDeleted ? (
        <IconButton
          label={
            deleted
              ? t({
                  comment:
                    "VoiceOver only: the button that takes a deleted item out of the bin. {itemName} is an item's name as the person typed it: never inflect it.",
                  message: `Restore ${itemName}`,
                })
              : t({
                  comment:
                    "VoiceOver only: the bin button on an item, which deletes it. {itemName} is an item's name as the person typed it: never inflect it.",
                  message: `Delete ${itemName}`,
                })
          }
          fill={band.iconFill}
          onPress={() => onSetDeleted(item.id, !deleted)}>
          {deleted ? <RestoreIcon color={band.ink} size={16} /> : <TrashIcon color={band.ink} size={16} />}
        </IconButton>
      ) : null}
    </>
  );

  if (item.note === null) {
    return (
      <View style={[styles.row, { backgroundColor: band.color }]}>
        {checkbox}
        {actions}
      </View>
    );
  }

  return (
    <View style={[styles.noted, { backgroundColor: band.color }]}>
      {checkbox}
      <ItemNote itemId={item.id} note={item.note} expanded={expanded} ink={band.ink} onToggle={onToggleNote} />
      <View style={[styles.actions, { height: tapHeight }]}>{actions}</View>
    </View>
  );
});
