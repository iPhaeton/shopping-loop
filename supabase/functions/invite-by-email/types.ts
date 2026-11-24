export interface Invitation {
  logId: string;
  /** Normalised by the RPC: trimmed and lowercased. */
  address: string;
  addressHash: string;
  inviterName: string;
  /** The inviter's saved language if the invitation is translated into it (D5), else `en`. */
  locale: string;
}

export interface Message {
  to: string;
  subject: string;
  html: string;
  text: string;
  optOutUrl: string;
}
