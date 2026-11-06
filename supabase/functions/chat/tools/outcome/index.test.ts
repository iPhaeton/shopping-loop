import { decodeCursor, encodeCursor } from '../cursor/index.ts';
import { SessionRevoked, writeStatus } from './index.ts';

const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';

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

describe('the cursor', () => {
  it('round-trips', () => {
    const keyset = { at: '2026-09-01T11:00:00.123456+00:00', id: LIST };
    const cursor = encodeCursor('bin', keyset);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(cursor, 'bin')).toEqual(keyset);
  });

  it("refuses the other stream's cursor", () => {
    expect(decodeCursor(encodeCursor('live', { at: '2026-09-01T11:00:00Z', id: LIST }), 'bin')).toBeNull();
  });

  it('refuses a forged cursor that would add to the or() filter', () => {
    const forge = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
    expect(decodeCursor(forge({ s: 'live', t: '2026-09-01T11:00:00Z",id.gt."0', id: LIST }), 'live')).toBeNull();
    expect(decodeCursor(forge({ s: 'live', t: '2026-09-01T11:00:00Z', id: `${LIST}"),or(id.gt.0` }), 'live')).toBeNull();
    expect(decodeCursor('%%%', 'live')).toBeNull();
    expect(decodeCursor(forge({ s: 'live' }), 'live')).toBeNull();
  });
});
