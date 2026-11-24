import { optOutAnswer } from '../_shared/inviteEmail/index.ts';
import { inviteSettings } from '../_shared/inviteSettings/index.ts';
import { signatureMatches } from '../_shared/optOut.ts';
import { serviceClient } from '../_shared/supabase.ts';
import { HASH } from './constants.ts';

/**
 * Stops invitation emails to one address (task 47, D8). Both of the email's ways in reach it: the
 * opt-out link (GET, a browser) and the one-click `List-Unsubscribe` (POST, the mail client, body
 * `List-Unsubscribe=One-Click`). Both do the same, and doing it twice changes nothing. D10c accepts
 * that a link scanner's GET opts the address out: the cost is a missed email, never a missed
 * invitation.
 *
 * The link carries `a`, the address's SHA-256 in hex, `s`, its signature (`_shared/optOut.ts`), and
 * `l`, the email's language. The hash goes into `email_opt_outs`, which only the service role
 * reaches; `invite_by_email` then saves every invitation to the address with no email.
 *
 * `verify_jwt = false` in `config.toml`: the recipient has no account, so the call carries no token.
 * The signature is the check. The answer is plain text in the email's language, with no CORS: it is a
 * navigation, not a fetch.
 */

Deno.serve(async (request) => {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
  }

  const query = new URL(request.url).searchParams;
  const locale = query.get('l');

  const secret = inviteSettings().optOutSecret;
  if (!secret) {
    console.error('invite-email-opt-out: INVITE_OPT_OUT_SECRET unset, no link can be checked');
    return answer(locale, 500, 'invalid');
  }

  const hash = query.get('a') ?? '';
  if (!HASH.test(hash) || !(await signatureMatches(hash, query.get('s') ?? '', secret))) return answer(locale, 400, 'invalid');

  // `bytea` goes through PostgREST as `\x` and hex.
  const { error } = await serviceClient()
    .from('email_opt_outs')
    .upsert({ email_hash: `\\x${hash}` }, { onConflict: 'email_hash', ignoreDuplicates: true });
  if (error) {
    console.error(`invite-email-opt-out ${hash.slice(0, 8)}: ${error.code}`);
    return answer(locale, 500, 'invalid');
  }
  console.log(`invite-email-opt-out ${hash.slice(0, 8)}: opted out`);
  return answer(locale, 200, 'done');
});

/** The plain-text answer, in the email's language (`l`). */
function answer(locale: string | null, status: number, outcome: 'done' | 'invalid'): Response {
  return new Response(optOutAnswer(locale, outcome), {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
