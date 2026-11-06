export type Props = {
  sentence: string;
  label: string;
  visibleLabel: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};
