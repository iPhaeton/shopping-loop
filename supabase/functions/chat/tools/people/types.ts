export type MemberRow = { user_id: string; email: string; name: string | null; role: string };
export type InvitationRow = {
  invitation_id: string;
  user_id: string;
  name: string;
  role: string;
  created_at: string;
};
