import type { Role } from '../../state/types';

export type MemberRow = { user_id: string; email: string; name: string | null; role: Role };

/**
 * Somebody who has access to a list. Not part of `State`: the roster is not cached, the reducer
 * models no members, and there is nothing for `replay` to fold — so it lives here with `Result`,
 * as an API shape, and the sharing screen holds it in `useState`.
 *
 * `name` is `null` for an account that hasn't cleared the name gate yet (pre-migration rows) — the
 * sharing screen falls back to `email` for those, never the reverse.
 */
export type Member = { userId: string; email: string; name: string | null; role: Role };

/** Somebody a search-by-name turned up — enough to show and to invite, nothing else. */
export type UserSuggestion = { userId: string; name: string };

export type UserSuggestionRow = { user_id: string; name: string };

/**
 * An open invitation to a list, as an owner of it sees one on Sharing. Suppressed ones are included
 * on purpose: an invitee who blocked the inviter stays *Invited* on this side until the invitation
 * expires (D2), so nothing here tells a block apart from a person who has not answered yet.
 *
 * **Two kinds** (task 47). `person` is an invitation by name. `address` is one sent to an email
 * address, whether it waits for an account to be created with it or already reached an existing
 * one: either way the owner sees only the address they typed, never whose account it is (D2), until
 * the invitee answers. `withdrawInvitation` takes either kind's id.
 */
export type PendingInvitation =
  | { kind: 'person'; invitationId: string; userId: string; name: string; role: Role; createdAt: string }
  | { kind: 'address'; invitationId: string; email: string; role: Role; createdAt: string };

/** `email` is set exactly for an address invitation, and then `user_id` and `name` are null. */
export type PendingInvitationRow = {
  invitation_id: string;
  user_id: string | null;
  name: string | null;
  role: Role;
  created_at: string;
  email: string | null;
};
