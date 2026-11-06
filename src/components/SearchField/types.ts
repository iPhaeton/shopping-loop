export type Props = {
  /** Also the field's label: `Search lists` / `Search items`. */
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
};
