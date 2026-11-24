import { corsHeaders } from 'npm:@supabase/supabase-js@2.112.4/cors';

import { isInviteLocale, renderInviteEmail } from '../_shared/inviteEmail/index.ts';
import { inviteSettings } from '../_shared/inviteSettings/index.ts';
import type { InviteSettings } from '../_shared/inviteSettings/types.ts';
import { optOutSignature, optOutUrl } from '../_shared/optOut.ts';
import { callerOf, serviceClient } from '../_shared/supabase.ts';
import { FAILURES, FROM, ROLES, SEND_TIMEOUT_MS, UUID } from './constants.ts';
import type { Invitation, Message } from './types.ts';

/**
 * Invites an email address to a list (task 47). The app calls this instead of the RPC: it runs
 * `invite_by_email` as the caller, answers, and only then, in the background, sends the invitation
 * email if the RPC decided one goes.
 *
 * **The answer never says whether an email goes, or whether the address has an account (D2).** Its
 * status, body and timing are settled before anything about sending is known: `200` with
 * `{ dailyCapReached }`, which depends only on the overall daily count. The RPC never returns its send
 * decision either, because anyone signed in can call it directly; it writes the decision into the
 * `invitation_email_log` row it returns the id of, which only the service role reads.
 *
 * **Every reason for no email is silent:** an address with an account (it got an in-app invitation),
 * the per-address or overall cap, an opt-out, a failed send. Nothing is retried, and the invitation
 * stands whatever happens to its email. The logs name an address only by the first 8 hex characters
 * of its hash, never in full.
 *
 * `verify_jwt` is on, the default. **CORS**, as `delete-account` explains: the web app calls it.
 */

/** The edge runtime's: keeps the worker alive for a promise after the answer has gone. */
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const response = await invite(request);
  for (const [name, value] of Object.entries(corsHeaders)) response.headers.set(name, value);
  return response;
});

async function invite(request: Request): Promise<Response> {
  const caller = await callerOf(request);
  if (caller instanceof Response) return caller;
  const { supabase, user } = caller;

  const body = await readBody(request);
  if (!body) {
    const { status, message } = FAILURES.invalid_invitation;
    return Response.json({ code: 'invalid_invitation', message }, { status });
  }

  const { data, error, status } = await supabase.rpc('invite_by_email', {
    p_list_id: body.listId,
    p_email: body.email,
    p_role: body.role,
  });
  console.log(`invite_by_email: ${status}`);
  // PostgREST's own status and words, unchanged, so the app reads them as it reads the RPC's.
  if (error) return Response.json({ code: error.code, message: error.message }, { status });

  const row = Array.isArray(data) ? data[0] : null;
  // A 500, which the app reads as retryable and answers with its own connection sentence, so these
  // words are never shown and need no mapping.
  if (!row) return Response.json({ code: 'unexpected', message: 'invite_by_email returned no row' }, { status: 500 });

  const saved = user.user_metadata?.locale;
  EdgeRuntime.waitUntil(
    sendIfEmailed({
      logId: row.log_id,
      address: row.address,
      addressHash: row.address_hash,
      inviterName: row.inviter_name ?? '',
      locale: isInviteLocale(saved) ? saved : 'en',
    })
  );
  return Response.json({ dailyCapReached: row.daily_cap_reached === true });
}

/** `{ listId, email, role }`, or null when the body is not that. The RPC judges the address itself. */
async function readBody(request: Request): Promise<{ listId: string; email: string; role: string } | null> {
  try {
    const { listId, email, role } = await request.json();
    if (typeof listId !== 'string' || !UUID.test(listId)) return null;
    if (typeof email !== 'string') return null;
    if (typeof role !== 'string' || !ROLES.includes(role)) return null;
    return { listId, email, role };
  } catch {
    return null;
  }
}

/** Runs after the answer has gone. Sends at most one email, and never throws. */
async function sendIfEmailed({ logId, address, addressHash, inviterName, locale }: Invitation): Promise<void> {
  const hash8 = addressHash.slice(0, 8);
  try {
    const { data: log, error } = await serviceClient()
      .from('invitation_email_log')
      .select('emailed')
      .eq('id', logId)
      .maybeSingle();
    if (error || !log) {
      console.error(`invite-by-email ${hash8}: log row unread (${error?.code ?? 'no row'}), nothing sent`);
      return;
    }
    if (!log.emailed) return;

    const settings = inviteSettings();
    const secret = settings.optOutSecret;
    if (!secret) {
      console.warn(`invite-by-email ${hash8}: INVITE_OPT_OUT_SECRET unset, nothing sent: an email whose opt-out cannot work never goes`);
      return;
    }
    const transport = transportOf(settings);
    if (!transport) {
      console.warn(`invite-by-email ${hash8}: invite mail not configured, nothing sent`);
      return;
    }

    const signature = await optOutSignature(addressHash, secret);
    const link = optOutUrl({ base: settings.linkBase, addressHash, signature, locale });
    const email = renderInviteEmail({ locale, name: inviterName, email: address, optOutUrl: link });

    const response = await transport.send({ to: address, ...email, optOutUrl: link });
    if (response.ok) {
      console.log(`invite-by-email ${hash8}: sent through ${transport.name}`);
    } else {
      const answer = redact(await response.text().catch(() => ''), address).slice(0, 500);
      console.error(`invite-by-email ${hash8}: ${transport.name} answered ${response.status}, nothing sent: ${answer}`);
    }
  } catch (failure) {
    console.error(`invite-by-email ${hash8}: send failed: ${redact(String(failure), address).slice(0, 500)}`);
  }
}

/**
 * Where the email goes (`inviteSettings`): the local stack's Mailpit, or, on cloud, Resend's API with
 * the invitations' own key (`RESEND_INVITE_API_KEY`), which is separate from GoTrue's, so either can
 * be revoked alone. Null on cloud while that key is unset.
 */
function transportOf({ mailpitUrl: mailpit, resendKey: key }: InviteSettings): {
  name: string;
  send: (message: Message) => Promise<Response>;
} | null {
  if (mailpit) {
    return {
      name: 'mailpit',
      send: (m) =>
        post(`${mailpit.replace(/\/+$/, '')}/api/v1/send`, {}, {
          From: { Email: FROM.address, Name: FROM.name },
          To: [{ Email: m.to }],
          Subject: m.subject,
          HTML: m.html,
          Text: m.text,
          Headers: unsubscribeHeaders(m.optOutUrl),
        }),
    };
  }
  if (key) {
    return {
      name: 'resend',
      // No Reply-To: the inviter's address is never shown.
      send: (m) =>
        post('https://api.resend.com/emails', { Authorization: `Bearer ${key}` }, {
          from: `${FROM.name} <${FROM.address}>`,
          to: [m.to],
          subject: m.subject,
          html: m.html,
          text: m.text,
          headers: unsubscribeHeaders(m.optOutUrl),
        }),
    };
  }
  return null;
}

/** RFC 8058's one-click opt-out: a mail client POSTs `List-Unsubscribe=One-Click` to the same link. */
function unsubscribeHeaders(url: string): Record<string, string> {
  return { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
}

function post(url: string, headers: Record<string, string>, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
}

/** `text` with the address taken out, whatever its case: a transport's error may quote it. */
function redact(text: string, address: string): string {
  return text.replace(new RegExp(address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '<address>');
}
