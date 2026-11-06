import type { TextInputProps } from 'react-native';

export type Props = Omit<TextInputProps, 'placeholderTextColor' | 'keyboardAppearance' | 'selectionColor'>;
