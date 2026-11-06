export type Props = {
  pending: boolean;
  error: string | null;
  onTurnOn: () => void;
  onNotNow: () => void;
  onPrivacyPolicy: () => void;
};
