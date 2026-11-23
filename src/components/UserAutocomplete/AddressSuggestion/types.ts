import type { InviteTarget } from '../types';

export type Props = {
  /** The address typed, trimmed and lowercased. */
  email: string;
  disabled: boolean;
  onSelect: (target: InviteTarget) => void;
};
