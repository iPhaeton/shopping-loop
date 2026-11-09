import type { TextInputProps } from 'react-native';

export type Props = {
  placeholder: string;
  /** Label for the submit button, also used as its accessibility label. */
  buttonLabel: string;
  /** What the field starts with. For editing something that already has a value, like a list name. */
  initialValue?: string;
  autoFocus?: boolean;
  onSubmit: (value: string) => void;
  /** Adds a `Cancel` button before the submit one — for an editor that replaces something else
   * while it is open, like `ItemRow`'s rename. */
  onCancel?: () => void;
  /** The field's own label, where its placeholder is not the right name for it — Sharing's `Name`.
   * Defaults to the placeholder. */
  accessibilityLabel?: string;
  /**
   * Hands the text to the caller: set, and the bar shows `value` and reports edits through
   * `onChangeText` instead of keeping a draft, and never clears itself — Sharing's invite field,
   * whose text drives a search and whose submit may fail.
   */
  value?: string;
  onChangeText?: (text: string) => void;
  /** Whether the button is live, where "has non-blank text" is not the rule — Sharing's needs a
   * person picked from its suggestions. */
  canSubmit?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  /** Where the field stops taking text: the database's name limit, for a bar that writes a list
   * name or an item title. Absent on Sharing's search, which writes nothing. */
  maxLength?: number;
};

/** What `useAddBar` works from, under the names `AddBar` reads them by. */
export type AddBarInput = Pick<Props, 'onChangeText' | 'onSubmit'> & {
  initialValue: string;
  controlledValue: Props['value'];
  submittable: Props['canSubmit'];
};
