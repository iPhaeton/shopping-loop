import { supabase } from './supabase';

let queue: Promise<unknown> = Promise.resolve();

/**
 * Merges `data` into the signed-in account's `user_metadata`, after every earlier call from here has
 * finished. GoTrue merges by reading the user, changing the keys and writing the whole object back,
 * with no lock, and auth-js no longer queues its own calls. So two writes in flight at once lose one
 * of them: against the local stack (GoTrue v2.196.0, 2026-10-14), 20 concurrent pairs lost a key every
 * time, and sequential pairs never did.
 *
 * Two writers can meet. Apple's first sign-in saves the only copy of the name Apple ever sends
 * (`appleSignIn.ts`) at the moment the session start saves the app's language (`useAccountLocale`).
 * Every metadata write goes through here.
 */
export function saveUserMetadata(data: Record<string, unknown>): ReturnType<typeof supabase.auth.updateUser> {
  const write = queue.then(() => supabase.auth.updateUser({ data }));
  queue = write.catch(() => undefined);
  return write;
}
