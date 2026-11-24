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
