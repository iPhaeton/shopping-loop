/**
 * What running cases at once (`--parallel <n>`, scripts/chat-eval.mjs) needs to tell apart: which
 * cases must run alone, which of the function's log lines are whose, and which rows in a snapshot
 * another worker put there. Pure, so its tests need no stack.
 *
 * Each worker has four accounts of its own with the same names (`peopleOf` in fixture.mjs). Two
 * things still reach across workers: the people search (`search_users_by_name`), which reads every
 * named account, so a case that searches runs alone, after the others; and the edge runtime's one log.
 */

/**
 * The cases that run alone, by id: on a paid run, any whose stored runs ever called `find_people`;
 * on the fake provider, any whose script calls it. A paid run of another case that searches anyway
 * sends its whole case to run alone (`searched`).
 */
export function aloneCases(cases, store, fake) {
  if (fake) return new Set(cases.filter((kase) => JSON.stringify(kase.fake ?? []).includes('"find_people"')).map((kase) => kase.id));
  const ids = new Set(cases.map((kase) => kase.id));
  const alone = new Set();
  for (const { invocation, line } of store) {
    if (!invocation.fake && ids.has(line.case) && searched(line.record)) alone.add(line.case);
  }
  return alone;
}

/** Whether a run's model called the people search, valid or not. */
export function searched(record) {
  return (record.calls ?? []).some((call) => call.startsWith('find_people'));
}

const USAGE = (label) =>
  new RegExp(
    `${label} \\d+: \\S+ stop=(\\S+) in=(\\d+) out=(\\d+) cache_read=(\\d+) cache_write=(\\d+) cost_micros=(\\d+) ms=(\\d+)(?: user=(\\S+))?`
  );
const NOTE = [/chat (anthropic|[a-z]+:\S+): /, /chat: not configured/, /chat quarantined: /];
const USER = / user=(\S+)$/;

/**
 * One run's share of the function's log since it started: each model call's tokens, the quarantined
 * model's apart (task 36 step 7d), and anything a host refused. On the local stack the loop ends each
 * line with the caller's id (`chat/index.ts`), so a line is this run's when it names `userId`.
 *
 * A note no line of the loop wrote, such as an adapter's `chat anthropic: 429 …`, carries no id: kept
 * on every run that overlapped it, marked `(any worker)` when other workers were running (`shared`).
 * Notes are shown and stored, never graded.
 *
 * @typedef {{ stop: string, in: number, out: number, cacheRead: number, cacheWrite: number, micros: number, ms: number }} Call
 * @param {string} text
 * @param {string} userId
 * @param {boolean} shared
 * @returns {{ usage: Call[], quarantined: Call[], notes: string[] }}
 */
export function logOf(text, userId, shared) {
  const lines = text.split('\n');
  const tokens = (label) =>
    lines
      .map((line) => line.match(USAGE(label)))
      .filter((match) => match && match[8] === userId)
      .map((m) => ({ stop: m[1], in: +m[2], out: +m[3], cacheRead: +m[4], cacheWrite: +m[5], micros: +m[6], ms: +m[7] }));
  const notes = lines
    .filter((line) => NOTE.some((pattern) => pattern.test(line)))
    .flatMap((line) => {
      const owner = line.match(USER)?.[1] ?? null;
      if (owner !== null && owner !== userId) return [];
      const note = line.replace(USER, '').replace(/^.*?(chat[ :])/, '$1').trim();
      return [owner === null && shared ? `(any worker) ${note}` : note];
    });
  return { usage: tokens('chat call'), quarantined: tokens('chat quarantined call'), notes };
}

/**
 * Whether an answer that is no event stream came from the gateway because the function's container
 * is gone, not from the function: a 5xx with no `code`, which every answer of the function's own
 * carries (`fail` in chat/protocol/index.ts). Kong's own read "name resolution failed", "An invalid
 * response was received from the upstream server", or nothing.
 */
export function unreachable(status, body) {
  if (status < 500) return false;
  try {
    return typeof JSON.parse(body)?.code !== 'string';
  } catch {
    return true;
  }
}

/** `docker stats`' memory figure ("914.2MiB", "1.2GiB", "0B") in MiB, or null when unreadable. */
export function mibOf(text) {
  const match = String(text).trim().match(/^([\d.]+)\s*(B|KiB|MiB|GiB)$/);
  if (!match) return null;
  return Number(match[1]) * { B: 1 / 1048576, KiB: 1 / 1024, MiB: 1, GiB: 1024 }[match[2]];
}

/**
 * The user ids in a run's snapshots outside its own worker's four (`own`). Only another worker's
 * stray invitation or block puts one there; such a run is run again, which, since what happened to it
 * came from outside, leaves no bias.
 */
export function foreignIds(snapshots, own) {
  const mine = new Set(own);
  const ids = snapshots
    .filter(Boolean)
    .flatMap((snapshot) => [
      ...snapshot.members.map((member) => member.user),
      ...snapshot.invitations.flatMap((invitation) => [invitation.inviter, invitation.invitee]),
      ...snapshot.notifications.map((notification) => notification.to),
      ...snapshot.blocks.flatMap((block) => [block.by, block.of]),
      ...snapshot.names.map((name) => name.id),
    ]);
  return [...new Set(ids.filter((id) => !mine.has(id)))];
}
