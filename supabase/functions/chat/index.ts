import { corsHeaders } from 'npm:@supabase/supabase-js@2.112.4/cors';

import { callerOf, serviceClient } from '../_shared/supabase.ts';
import { anthropicAdapter } from './adapters/anthropic.ts';
import { LOCAL_SUPABASE_URL } from './adapters/constants.ts';
import { fakeAdapter } from './adapters/fake/index.ts';
import { adapterFor, overrideFor, quarantinedSettings } from './adapters/index.ts';
import { openaiCompatibleAdapter } from './adapters/openai-compatible.ts';
import { verboseAdapter, verboseOn } from './adapters/verbose/index.ts';
import { admit, runTurn } from './loop/index.ts';
import type { TurnTools, UsageStore } from './loop/types.ts';
import { SYSTEM_PROMPT } from './prompt/constants.ts';
import { promptVersion } from './prompt/index.ts';
import { MAX_BODY_BYTES } from './protocol/constants.ts';
import { checkConversation, checkInput, fail, parseRequest, readSettings } from './protocol/index.ts';
import { eventStream } from './sse/index.ts';
import type { Db } from './tools/db/types.ts';
import { cardFor, deferredNames, everyToolSpec, resolve, runTool, toolSpecs, unwrap, WAITING } from './tools/index.ts';
import { QUARANTINED_PROMPT } from './tools/quarantined/constants.ts';
import type { ToolContext } from './tools/tool/types.ts';
import { limitMicros } from './usage/index.ts';

/**
 * The AI assistant (task 36): one chat turn per request, streamed back as server-sent events. The
 * design is in ai/tasks/36-ai-chat/description-step-1.md, the wire format in `protocol/index.ts`, and the
 * turn in `loop/index.ts`. This file only wires in the real database, model and clock.
 *
 * `verify_jwt` is on, the default, and `callerOf` is the real check. Every tool runs as the caller;
 * the service role touches `ai_usage` and nothing else.
 *
 * **CORS.** The web app calls this from a browser. The local stack's Kong answers the preflight and
 * adds the headers itself, but the hosted gateway does neither, so the function does, as
 * `delete-account` does.
 *
 * **The eval's override** (task 36 step 4): on the local stack only, `x-chat-model` and
 * `x-chat-effort` pick another priced model and effort for one request (`overrideFor`). On a cloud
 * project both headers are ignored.
 */
// Task 53: `tools` carries the core, `find_tools` and `call_tool`; the version covers every definition.
const TOOLS = toolSpecs();
const PROMPT = promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT);
const ADAPTERS = {
  anthropic: anthropicAdapter,
  fake: fakeAdapter,
  mistral: openaiCompatibleAdapter,
  scaleway: openaiCompatibleAdapter,
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const response = await chat(request);
  for (const [name, value] of Object.entries(corsHeaders)) response.headers.set(name, value);
  return response;
});

async function chat(request: Request): Promise<Response> {
  if (request.method !== 'POST') return fail('invalid_request');

  const caller = await callerOf(request);
  if (caller instanceof Response) return caller;
  const { supabase, user } = caller;

  const configured = readSettings((name) => Deno.env.get(name));
  const settings =
    configured &&
    overrideFor(configured, { model: header(request, 'x-chat-model'), effort: header(request, 'x-chat-effort') });
  const adapter = settings && adapterFor(settings, ADAPTERS);
  // The quarantined model (step 7b): the same provider and effort, and a price, or no chat at all.
  const quarantined = settings && adapterFor(quarantinedSettings(settings), ADAPTERS);
  if (!settings || !adapter || !quarantined) {
    const why = !settings
      ? configured
        ? 'override refused'
        : 'unreadable settings'
      : adapter
        ? 'quarantined model'
        : `provider ${settings.provider}`;
    console.error(`chat: not configured (${why})`);
    return fail('chat_not_configured');
  }

  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) return fail('invalid_request');
  const parsed = parseRequest(new Uint8Array(await request.arrayBuffer()));
  if (!parsed) return fail('invalid_request');

  const prompt = await PROMPT;
  const resuming = parsed.input.type === 'decisions';
  const refused =
    checkConversation(parsed.conversation, {
      model: adapter.id,
      prompt,
      maxContextTokens: settings.maxContextTokens,
      validTranscript: adapter.validateTranscript,
      deferred: deferredNames(),
      resuming,
    }) ?? checkInput(parsed, WAITING);
  if (refused) return fail(refused);

  const usage = usageStore();
  const limit = limitMicros(settings.dailyLimitUsd);
  let admitted;
  try {
    admitted = await admit({ user, usage, limitMicros: limit, resuming });
  } catch (error) {
    console.error(`chat: ${(error as Error).message}`);
    return fail('model_unavailable');
  }
  if ('code' in admitted) return fail(admitted.code);

  // One per request, so the turn's counters (`find_people`'s searches) last exactly one turn. The
  // loop owns the conversation's handles map, the quarantined model's accounting and the loaded tools
  // (task 53), and hands them to each call.
  const context: Omit<ToolContext, keyof TurnTools> = {
    db: supabase as unknown as Db,
    newId: () => crypto.randomUUID(),
    userId: user.id,
    email: user.email ?? null,
    turn: { searches: 0 },
  };
  // Task 39: on the local stack, `CHAT_VERBOSE` prints both models' exchanges to this log.
  const verbose = verboseOn(settings);
  // On the local stack each of the loop's lines ends with the caller's id, so the eval's parallel runs
  // (`--parallel`, scripts/chat-eval.mjs) can each read their own tokens from the one shared log.
  // Staging and production log as before.
  const local = settings.supabaseUrl === LOCAL_SUPABASE_URL;
  const body = eventStream((emit, signal) =>
    runTurn({
      adapter: verbose ? verboseAdapter(adapter, 'main', (block) => console.log(block)) : adapter,
      quarantined: verbose ? verboseAdapter(quarantined, 'quarantined', (block) => console.log(block)) : quarantined,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      unwrap,
      resolve,
      cardFor,
      runTool: (resolved, turn) => runTool(resolved, { ...context, ...turn }),
      usage,
      userId: user.id,
      prompt,
      limitMicros: limit,
      maxCalls: settings.maxCallsPerTurn,
      todayMicros: admitted.todayMicros,
      request: parsed,
      emit,
      signal,
      now: () => Date.now(),
      log: (line) => console.log(local ? `${line} user=${user.id}` : line),
    })
  );
  return new Response(body, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}

function header(request: Request, name: string): string | null {
  return request.headers.get(name)?.trim() || null;
}

/** `ai_usage` through its two functions, with the service role: the only thing that client does. */
function usageStore(): UsageStore {
  const service = serviceClient();
  return {
    async today(userId) {
      const { data, error } = await service.rpc('ai_usage_today', { p_user_id: userId });
      if (error) throw new Error(`ai_usage_today: ${error.code}`);
      return Number(data);
    },
    async record(userId, call) {
      const { data, error } = await service.rpc('record_ai_usage', {
        p_user_id: userId,
        p_turn: call.turn,
        p_input: call.input,
        p_output: call.output,
        p_cache_read: call.cacheRead,
        p_cache_write: call.cacheWrite,
        p_cost_micros: call.costMicros,
      });
      if (error) throw new Error(`record_ai_usage: ${error.code}`);
      return Number(data);
    },
  };
}
