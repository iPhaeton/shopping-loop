/**
 * Where the invitation email (task 47) goes, and how its opt-out link is built and signed: on the
 * local stack and on cloud. Both invitation functions read them here and nowhere else.
 *
 * The local stack is recognised by `SUPABASE_URL`: inside its edge runtime that is
 * `http://kong:8000`, a name only the stack's Docker network resolves. On cloud it is the project's
 * https address. The local values are not secret and live here on purpose, not in `config.toml`'s
 * `[edge_runtime.secrets]`: the CLI's `secrets set` (2.116.0) uploads that whole table to the project
 * it targets, as it did to staging on 2026-11-23. There, Mailpit's address would have swallowed every
 * invitation, and the local opt-out secret, being public, would let anyone forge an opt-out link.
 *
 * On cloud only the owner's two secrets count, `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET`.
 * Nothing local is read there, even if it was uploaded. Should the local runtime's address ever
 * change, the local stack reads as cloud with neither secret set: it sends nothing and says so in
 * its log, and no local value can reach a real inbox.
 */

const LOCAL_SUPABASE_URL = 'http://kong:8000';

export interface InviteSettings {
  /** Mailpit's HTTP send API on the local stack; null on cloud. */
  mailpitUrl: string | null;
  /** Resend's key for the invitations, on cloud; null locally, or when the owner has not set it. */
  resendKey: string | null;
  /** The opt-out link's base: an address a browser can open. */
  linkBase: string;
  /** Signs the opt-out link (`optOut.ts`); null on cloud when unset. Changing it breaks every link sent. */
  optOutSecret: string | null;
}

export function inviteSettings(): InviteSettings {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  if (supabaseUrl === LOCAL_SUPABASE_URL) {
    return {
      // By its container's name on the stack's Docker network (the host's 54324).
      mailpitUrl: 'http://supabase_inbucket_shopping-list:8025',
      resendKey: null,
      // The stack's API as a browser on this machine reaches it, where `kong:8000` means nothing.
      linkBase: 'http://127.0.0.1:54321',
      // Any fixed value. Changing it breaks the local links already in Mailpit.
      optOutSecret: 'local-invite-opt-out-not-secret',
    };
  }
  return {
    mailpitUrl: null,
    resendKey: Deno.env.get('RESEND_INVITE_API_KEY') || null,
    linkBase: supabaseUrl,
    optOutSecret: Deno.env.get('INVITE_OPT_OUT_SECRET') || null,
  };
}
