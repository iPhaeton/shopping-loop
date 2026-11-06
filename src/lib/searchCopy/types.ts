import type { CompletionStatus } from '../../state/useCompletion/types';

export type Coverage = {
  status: CompletionStatus;
  searching: boolean;
  held: number;
} & ({ rows: 'lists'; total?: number } | { rows: 'items' });
