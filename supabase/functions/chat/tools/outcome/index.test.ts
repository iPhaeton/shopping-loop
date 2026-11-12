import { cardOutcome, writeStatus } from './index.ts';
import { SessionRevoked } from './SessionRevoked.ts';

describe('writeStatus', () => {
  const error = (status: number, code: string, message = 'words') => ({ data: null, error: { code, message }, status });

  it.each([
    ['no error', { data: 'applied', error: null, status: 200 }, { status: 'applied', code: null, message: null }],
    ['no error and no body', { data: null, error: null, status: 201 }, { status: 'applied', code: null, message: null }],
    ['target_deleted', { data: 'target_deleted', error: null, status: 200 }, { status: 'in_bin', code: null, message: null }],
    ['a duplicate key, its own insert already in place', error(409, '23505'), { status: 'applied', code: null, message: null }],
    ['a permission refusal', error(403, '42501'), { status: 'refused', code: '42501', message: 'words' }],
    ['a check constraint', error(400, '23514'), { status: 'refused', code: '23514', message: 'words' }],
    ['P0002, which PostgREST answers with 500', error(500, 'P0002'), { status: 'refused', code: 'P0002', message: 'words' }],
    ['a limit', error(400, 'LM002'), { status: 'refused', code: 'LM002', message: 'words' }],
    ['a failed fetch', error(0, ''), { status: 'failed', code: null, message: 'words' }],
    ['a server error', error(503, ''), { status: 'failed', code: null, message: 'words' }],
    ['an expired token', error(401, 'PGRST301'), { status: 'failed', code: null, message: 'words' }],
  ])('reads %s', (_, result, expected) => {
    expect(writeStatus(result)).toEqual(expected);
  });

  it('throws on a revoked session, told apart from other 42501s by its words', () => {
    expect(() => writeStatus(error(403, '42501', 'this device has been signed out'))).toThrow(SessionRevoked);
  });
});

// Step 7c: a card's one answer, a batch's included (a step 7b bug read every batch as failed).
describe('cardOutcome', () => {
  const row = (status: string, code: string | null = null, message: string | null = null) => ({ itemId: '⟦I1⟧', status, code, message });

  it('reads a single result by its own status, and an error as failed', () => {
    expect(cardOutcome({ status: 'applied', code: null, message: null }, false)).toEqual({ status: 'applied', code: null, message: null });
    expect(cardOutcome({ status: 'refused', code: '22023', message: 'words' }, false)).toEqual({ status: 'refused', code: '22023', message: 'words' });
    expect(cardOutcome({ status: 'cancelled', message: 'the user cancelled' }, false)).toEqual({ status: 'cancelled', code: null, message: 'the user cancelled' });
    expect(cardOutcome({ status: 'chosen', row: '⟦L1⟧' }, false)).toEqual({ status: 'chosen', code: null, message: null });
    expect(cardOutcome({ error: 'failed', message: 'The tool failed unexpectedly.' }, true)).toEqual({ status: 'failed', code: null, message: 'The tool failed unexpectedly.' });
  });

  it('reads a batch with every row applied as applied', () => {
    expect(cardOutcome([row('applied'), row('applied')], false)).toEqual({ status: 'applied', code: null, message: null });
  });

  it('reads a batch with some rows applied as partly_applied, with the counts', () => {
    expect(cardOutcome([row('applied'), row('in_bin'), row('refused', '42501', 'no'), row('applied')], false)).toEqual({
      status: 'partly_applied',
      code: null,
      message: null,
      counts: { done: 2, total: 4 },
    });
  });

  it('reads a batch with no row applied by its rows: their reason when they agree, the first status alone when not', () => {
    expect(cardOutcome([row('refused', 'LM003', 'full'), row('refused', 'LM003', 'full')], false)).toEqual({
      status: 'refused',
      code: 'LM003',
      message: 'full',
    });
    expect(cardOutcome([row('in_bin'), row('refused', '42501', 'no')], false)).toEqual({ status: 'in_bin', code: null, message: null });
  });
});
