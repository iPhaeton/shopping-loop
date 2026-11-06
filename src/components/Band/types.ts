import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type Props = {
  index: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};
