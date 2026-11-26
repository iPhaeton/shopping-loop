import { overQuota } from '../usage/index.ts';
import { Turn } from './Turn.ts';
import type { TurnArgs, UsageStore } from './types.ts';

/**
 * One turn of the chat: the checks before the stream opens (`admit`), then the model calls and the
 * tool calls between them (`runTurn`). The database, the adapter, the usage store and the clock all
 * come in as arguments, so Jest runs this with fakes.
 *
 * **The loop runs on the server, as the caller.** Every tool makes the call its twin in
 * `src/lib/*Api/index.ts` makes, with the caller's own token, so the model can do nothing the person
 * cannot do by tapping. Chat writes skip the outbox: they land on the server, and the realtime nudge
 * and the app's own re-read bring them to the screen.
 *
 * **Never log** message text, tool inputs or results, names, ids, handles or the conversation. One
 * line per model call and one per turn: codes, token counts, cost and durations. The one exception is
 * `CHAT_VERBOSE` on the local stack (task 39, `adapters/verbose/index.ts`), which wraps the adapters.
 *
 * **Handles** (step 7a): the turn owns the conversation's handles map. Every call is resolved against
 * it once (`resolve` in `tools/index.ts`), for its card and its run; every tool adds what it read; and
 * every reply has its handles swapped for names on the way to the phone, while the transcript keeps
 * what the model wrote.
 *
 * **The quarantined model** (step 7b, design point 9) is called by one tool, through the turn: the
 * turn checks the quota and the call cap before each call, counts it in `calls`, its cost and its log
 * line, and records it in `ai_usage` with `turn` false, as it does the main model's calls.
 */

/**
 * Consent first, then the quota. Both come before the stream opens, so either refusal is an ordinary
 * JSON answer with its status. `usage.today` failing throws, and `chat/index.ts` answers it.
 *
 * A decisions request (`resuming`, step 6) is not refused over the quota here: the user's confirmed
 * calls cost no model money, so they run and their cards get their outcomes, and the turn checks the
 * quota before its next model call, as before any call.
 */
export async function admit(args: {
  user: { id: string; user_metadata?: Record<string, unknown> };
  usage: UsageStore;
  limitMicros: number;
  resuming?: boolean;
}): Promise<{ todayMicros: number } | { code: 'consent_required' | 'over_quota' }> {
  const consent = args.user.user_metadata?.ai_chat_consent as { version?: unknown } | undefined;
  if (!(typeof consent?.version === 'number' && consent.version >= 1)) return { code: 'consent_required' };

  const todayMicros = await args.usage.today(args.user.id);
  if (!args.resuming && overQuota(todayMicros, args.limitMicros)) return { code: 'over_quota' };
  return { todayMicros };
}

/** The turn, until `done` or an early end: the `Turn` class in `Turn.ts`. */
export async function runTurn(args: TurnArgs): Promise<void> {
  await new Turn(args).run();
}
