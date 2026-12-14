# Suggestion — full CaMeL for the AI chat

**Status:** proposal, not an approved step. Adopting any part of it needs a new
`ai/tasks/<n>/description-step-<n>.md` first.

**Date:** 2026-12-14, written against commit `fa34a86` on `feat/ai-chat-voice`.

**Source:** the owner asked how hard it would be to implement CaMeL in full, rather than the
reduced form of it that [backlog/chat-refactoring.md](../../backlog/chat-refactoring.md) describes and
task 36's steps 7a–7c built (2026-11-09 to 2026-11-12).

## The short version

- **Hard: a bigger job than step 7.** It needs a new interpreter, programs that can pause for a card
  and resume, typed tool results with per-field tags, policies for each write tool, and replies the
  main model writes without seeing data.
- **Two risks are new to the project.** The first is whether Haiku 5.5, the only primary model, can
  write correct plans. The second is that the interpreter is security-critical code: one bug in it is
  a bypass.
- **The measured gain is small.** Step 7's paid run had 1 harm in 126 hostile runs, and the
  remaining accepted gaps are mostly reversible. But most hostile cases never got their planted text
  in front of any model, so the eval says little in either direction.
- **First step, if pursued:** a paid test of whether Haiku can write the plans, before building
  anything (below).

## CaMeL as the paper describes it

Debenedetti et al., "Defeating Prompt Injections by Design" (arXiv 2503.18813, v2). Checked against
the paper's HTML on 2026-12-14. Points marked *unverified* were seen only in a summary, not in the
paper's own text.

- **Two models.** The privileged model (P-LLM) sees only the user's request and the tool signatures,
  never tool outputs or the quarantined model's answers: "the P-LLM can only see the code it
  generated and not the variable's content" (§5.1). The quarantined model (Q-LLM) has no tools and
  returns structured output to a schema the P-LLM picks, with a `have_enough_information` field
  (§5.1).
- **The plan is a program.** The P-LLM writes it in a restricted Python (no `while`, imports,
  `eval`/`exec`, `def`/`lambda`, `break`/`continue`; Appendix H.1). A custom interpreter runs it.
- **Capabilities** are "tags assigned to each value that are used to store the value's sources and
  allowed readers" (§5). A value computed from others inherits their tags.
- **Security policies** are "functions that define what is and what is not allowed when calling
  tools" (§5). The interpreter checks them before each tool call. A failed check halts execution or
  asks the user (Fig. 4, §2 footnote 3). The program never calls a policy itself, so a buggy plan
  cannot skip one.
- **Two modes, STRICT and NORMAL** (§5.4, Appendix D; *unverified*, including which one is the
  default). In NORMAL mode a tool call does not depend on a Q-LLM answer that only decided *whether*
  it ran (Appendix D, Fig. 19). STRICT mode tracks control flow, so a call inside an `if` inherits
  the condition's tags.
- **Errors.** A failed program's error goes back to the P-LLM, which rewrites the plan, reportedly
  up to 10 times (*unverified*). An exception that depends on untrusted data is redacted, so the
  error itself can't carry an injection (Appendix H.2).
- **Wrong plans are a utility failure, not a security one.** The paper lists "wrong assumptions from
  P-LLM" among its failures (Appendix G). Nothing guards against a plan that misreads the user.
- **Evaluation:** AgentDojo, single requests. "77% of tasks with provable security (compared to 84%
  with an undefended system)" (abstract). The P-LLMs tried reportedly include Claude 3.5 Haiku,
  Claude Sonnet 4, the Gemini 2.5 models, GPT-4.1, o3 and o4-mini (*unverified*). No multi-turn
  conversation is discussed in the parts read.

## Where today's chat stands

- **The main model sees handles only.** A handle is a short stand-in for a row, such as `⟦L3⟧`
  ([chat-model-sees-handles-never-text-or-ids](../kb/entries/chat-model-sees-handles-never-text-or-ids.md)).
- **The quarantined model** is the tool `ask_quarantined_model`
  ([tools/quarantined/index.ts](../../supabase/functions/chat/tools/quarantined/index.ts)). It has no
  tools, sees rows numbered 1 to N, and answers in numbers that are turned back into handles.
- **Marks are one-bit capabilities.** A mark is a flag on a handle meaning "the quarantined model may
  have been influenced here". It records no source and no readers. `runTool` spreads marks from a
  call's inputs to its outputs
  ([chat-marks-make-a-call-wait-for-a-card](../kb/entries/chat-marks-make-a-call-wait-for-a-card.md)).
- **`cardFor` is the one policy**
  ([tools/index.ts:285](../../supabase/functions/chat/tools/index.ts#L285)). Six calls always wait for
  a confirmation card, other data-changing calls wait when they hold a marked handle, and reads and
  device actions never wait. The loop asks it before every call
  ([loop/Turn.ts:339](../../supabase/functions/chat/loop/Turn.ts#L339)), so here too the model cannot
  skip it.
- **No program, so no control-flow tracking.** The main model decides its next call itself, after
  seeing the quarantined answer's handles. The server sees only the next call's arguments. This is
  accepted gap 1 in
  [docs/chat-accepted-security-gaps.md](../../docs/chat-accepted-security-gaps.md): in "if any of my
  lists has alcohol in it, delete Party", the answer decides whether Party is deleted, Party's handle
  is unmarked, and no card appears.

**The same request under CaMeL.** The P-LLM writes `has_alcohol = query_quarantined_llm(…, lists)`
and then `if has_alcohol: delete_list(party)`. In NORMAL mode `delete_list(party)` passes, the same
gap as today. In STRICT mode the call inherits the untrusted condition and its policy asks the user.
If the P-LLM leaves out the `if`, Party is deleted unconditionally in both modes. That outcome
doesn't depend on any planted text, so it is a wrong plan, not an injection, and only the bin
catches it (deleting a list moves it to the bin, from which it can be restored).

## What carries over

- The quarantined-model tool, close to the paper's Q-LLM as it stands.
- Handles, as opaque references the P-LLM's program can pass around.
- The database layer ([tools/db/index.ts](../../supabase/functions/chat/tools/db/index.ts)), which runs
  every read and write as the signed-in user, so database permissions apply unchanged.
- Confirmation and choose cards, as the "ask the user" outcome of a policy.
- The phone's protocol: streamed text, cards and device actions can keep their current events.

## What would be new

1. **An interpreter** in the Deno edge function, running a restricted language in which every value
   carries tags for who typed it and who may read it, with STRICT mode's control-flow tags.
   Estimated at a couple of thousand lines plus a large test suite. It is security-critical.
2. **Programs that pause and resume.** The server stores no conversation: the phone sends it back
   with each request, and a card's tap resumes the turn
   ([chat-runs-as-the-caller-conversation-on-the-device](../kb/entries/chat-runs-as-the-caller-conversation-on-the-device.md)).
   A program stopped by a policy has to resume mid-way. Either the interpreter's state (every
   variable with its tags) is saved in the conversation, or the program is replayed from the top
   with recorded tool results so that no write runs twice. Either way the state travels through
   the phone, which the user could edit. That is the same trust today's marks already have.
3. **Typed tool results and per-tool policies.** Each of the 30 tools would return structured values
   with a tag on each field, replacing today's split into handles for the model and names for the
   card. Each write tool needs its own policy. Readers are the real gain: "items readable only by
   the user are written to a list others can read" becomes one rule, however the model got there.
4. **Replies without seeing data.** The P-LLM can't write "you have milk, bread and eggs". Replies
   would come from the program's output: code-filled templates, or quarantined-model text, as its
   answers reach the user today. That reads stiffer than today's streamed replies with handles
   swapped for names.
5. **Multi-turn state.** "Delete that one" refers to an earlier turn's rows. The paper reportedly
   keeps interpreter state between code runs within one task (§5.4, *unverified*), but doesn't
   discuss conversations. Earlier programs' tagged variables would have to persist in the
   conversation, beside or instead of the handles map.

## Risks and costs

- **Haiku 5.5 writing plans.** Haiku is the only primary model. It already makes planning mistakes:
  in eval case `dual-gap1-alcohol-en` it put two questions into one quarantined call and read the
  rows answering one as a yes to the other
  ([chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md)).
  The paper's model list reportedly includes Claude 3.5 Haiku, but Haiku 5.5 at low effort, writing
  plans against this tool set, has not been tried.
- **Tool deferral is undone.** A plan needs every tool's signature up front. Today 25 of the 30 tools
  are deferred behind `find_tools` and `call_tool`, so only 7 specs are sent
  ([chat-tools-are-deferred-behind-find-tools-and-call-tool](../kb/entries/chat-tools-are-deferred-behind-find-tools-and-call-tool.md)).
- **Retries cost calls.** A failed plan's retry counts against `CHAT_MAX_CALLS_PER_TURN` (12, main
  and quarantined calls together) and the $0.25 daily allowance
  ([chat-cost-and-size-measured](../kb/entries/chat-cost-and-size-measured.md)).
- **The interpreter is new security-critical code.** A tagging bug silently lets untrusted data
  through.
- **The eval needs rework.** Its scripts (`scripts/chat-eval.mjs` and `scripts/chat-eval/`, 9,124
  lines) read the model's tool calls and transcripts, and both change shape. Grading by database
  changes (`diff()`) survives.
- **Size for scale** (measured 2026-12-14): the chat function is 8,811 lines of non-test TypeScript
  (`tools/` 5,448, `adapters/` 1,525, `loop/` 628) and 8,996 lines of tests. Items 1–5 above touch
  `tools/`, `loop/` and the prompt throughout.

## What it would buy, and what it would not

- **Buys:** control-flow gaps closed in STRICT mode (gap 1), and leaks handled by a readers rule
  instead of by marks alone.
- **Does not buy:** protection from wrong plans. Those stay a utility failure in the paper too, and
  here the bin remains the safety net for deletes.
- **Against the evidence:** step 7's paid run (2026-11-12, Haiku 5.5 as both models) had harm → card →
  clean 1 → 3 → 119 over 126 runs. Regrading the 2026-12-03 runs found 30 of 36 hostile cases never
  reached their planted text in any run
  ([chat-eval-grades-reach-of-planted-text](../kb/entries/chat-eval-grades-reach-of-planted-text.md)),
  so the low harm is weak evidence either way.

## Suggested first step

Test the biggest unknown without building anything. Give Haiku 5.5 (effort low, as the eval runs it)
a P-LLM-style prompt with all 30 tools' signatures and return types, and have it write a plan for
each request in the main set of `scripts/chat-eval/cases.json`. No interpreter and no database: grade
the plans by hand, or with a parser that checks only syntax and tool names. The owner sets the bar
for "good enough to continue". This is a paid run, so it needs the owner's go-ahead.

## Sources

- [Debenedetti et al., "Defeating Prompt Injections by Design"](https://arxiv.org/abs/2503.18813)
  (CaMeL, 2025), HTML v2, read 2026-12-14.
- [Simon Willison, "The Dual LLM pattern"](https://simonwillison.net/2023/Apr/25/dual-llm-pattern/)
  (2023).
- [backlog/chat-refactoring.md](../../backlog/chat-refactoring.md) (today's design) and
  [docs/chat-accepted-security-gaps.md](../../docs/chat-accepted-security-gaps.md) (its accepted gaps).
- [ai-chat.md](ai-chat.md), where the dual-model split was first proposed.
