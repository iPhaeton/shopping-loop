export type Props = {
  mode: 'search' | 'create';
  /** `New list` or `New item`. */
  newLabel: string;
  dot: boolean;
  summary?: string;
  onPress: () => void;
};
