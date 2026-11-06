import type { Props as PickerProps, SegmentedOption } from '../types';

export type Props<T extends string> = Pick<PickerProps<T>, 'value' | 'labelFor' | 'onChange'> & {
  option: SegmentedOption<T>;
  disabled: boolean;
  size: NonNullable<PickerProps<T>['size']>;
};
