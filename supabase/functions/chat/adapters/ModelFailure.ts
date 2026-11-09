import type { FailureCode } from '../protocol/types.ts';

/** A model call that failed for a reason the app can be told, as a `FAILURES` code. */
export class ModelFailure extends Error {
  constructor(readonly code: Extract<FailureCode, 'model_unavailable' | 'chat_not_configured' | 'invalid_request'>) {
    super(code);
  }
}
