---
id: chat-open-models-run-on-scaleway-only
title: The chat's open-weight models were proven on Scaleway only, six of them; `mistral:` (Mistral's own API) is coded but never run, and Scaleway reads no prompt cache
type: environment
status: current
tags: [chat, scaleway, mistral, pricing, openai]
sources: [ai/tasks/36-ai-chat/implementation-log-step-4.md, supabase/functions/chat/adapters/openai-compatible.ts, supabase/functions/chat/usage/constants.ts]
last_verified: 2026-11-06
verify: test -f supabase/functions/chat/adapters/openai-compatible.ts && grep -q "'scaleway:mistral-medium-3.5-128b'" supabase/functions/chat/usage/constants.ts && grep -q "'mistral:mistral-small-2603'" supabase/functions/chat/usage/constants.ts && grep -q 'openai@7.45.1' supabase/functions/chat/adapters/openai-compatible.ts
related: [chat-eval-is-the-owners-paid-run, edge-functions-local-dev-loop]
indexed: false
---

The second adapter, `adapters/openai-compatible.ts` with `openaiMessages/index.ts` (`npm:openai@7.45.1`),
was run over HTTP only against Scaleway: `qwen3.5-397b-a17b`, `qwen3-235b-a22b-instruct-2507`,
`gemma-4-26b-a4b-it`, `gpt-oss-120b`, `mistral-small-3.2-24b-instruct-2506`,
`mistral-medium-3.5-128b`. The owner chose Mistral on Scaleway because Mistral's own API key needs a
monthly plan (decision 16); `mistral:mistral-small-2603` stays in `HOSTS`, `FORMS`, `PRICES` and
`adapterFor`, **never run**. Each model's request form and reasoning setting are in the log
(decisions 1–8, 16, 17, "Facts looked up").

- **Set aside 2026-11-02** (owner): Qwen3.5 397B, Qwen3 235B and Mistral Medium 3.5 128B, with Sonnet and Opus, while Gemma 4 26B, gpt-oss-120b and Mistral Small 3.2 (plus Haiku) manage; see [chat-eval-is-the-owners-paid-run](chat-eval-is-the-owners-paid-run.md).
- **No prompt cache is read on Scaleway**, so every call pays the whole prompt (3.6k–5.7k tokens).
  That makes Mistral Medium and both Qwens cost more per turn than Sonnet.
- **Prices are in EUR**, converted at the ECB rate of 2026-10-29's lookup (1.1133; euro cents ×
  11,133 µ$ exactly) in `PRICES`; a price change needs the same conversion.
- **The pricing page 403s WebFetch and `curl`** (a bot check). The Playwright browser loads it and
  `browser_evaluate` reads its tables; try that first.
- **Type-checking `openai-compatible.ts`** needs `npm:openai@7.45.1` mapped to a scratch
  `npm install --legacy-peer-deps openai@7.45.1`. Never add `openai` to `package.json`: npm then
  hoists `ws` 8.22 over the 7.5.13 that React Native's and Metro's tooling use (tried, reverted).
