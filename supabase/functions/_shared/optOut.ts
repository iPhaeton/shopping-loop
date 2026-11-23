/**
 * The invitation email's opt-out link (task 47, D8): `invite-by-email` signs it, and
 * `invite-email-opt-out` checks it. The link carries the address's SHA-256 (hex, as `invite_by_email`
 * returns it), never the address, and a signature over that hash, so nobody can opt out an address
 * from its hash alone.
 *
 * The signature is HMAC-SHA256 over the hex hash's UTF-8 bytes, keyed by `INVITE_OPT_OUT_SECRET` on
 * cloud (`inviteSettings.ts`), in base64url without padding. Changing the secret breaks every link
 * already sent.
 */

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function optOutSignature(addressHash: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return base64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(addressHash))));
}

/** Whether `given` is `addressHash`'s signature, compared in constant time: no early exit on a byte. */
export async function signatureMatches(addressHash: string, given: string, secret: string): Promise<boolean> {
  const expected = encoder.encode(await optOutSignature(addressHash, secret));
  const actual = encoder.encode(given);
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected[i] ^ actual[i];
  return difference === 0;
}

/**
 * The link, under `base`: `inviteSettings().linkBase`, an address a browser can open (`SUPABASE_URL`
 * on cloud, the stack's API locally). `l` is the email's language, which the opt-out answers in.
 */
export function optOutUrl({
  base,
  addressHash,
  signature,
  locale,
}: {
  base: string;
  addressHash: string;
  signature: string;
  locale: string;
}): string {
  const query = new URLSearchParams({ a: addressHash, s: signature, l: locale });
  return `${base.replace(/\/+$/, '')}/functions/v1/invite-email-opt-out?${query}`;
}
