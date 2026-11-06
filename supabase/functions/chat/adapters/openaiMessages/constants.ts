import type { Form } from './types.ts';

export const MAX_TOKENS = 8000;

/**
 * Each model's form, from its host's documentation on 2026-10-28, until a run proves otherwise.
 *
 * - Mistral's request schema allows no field it does not list, and lists no `stream_options`; Mistral
 *   Small takes `reasoning_effort` `none` or `high` (docs.mistral.ai, "Reasoning").
 * - Scaleway's reasoning models take the efforts its model catalog lists; `gpt-oss-120b` can't turn
 *   reasoning off, and `qwen3-235b-a22b-instruct-2507` and `mistral-small-3.2-24b-instruct-2506`
 *   don't reason at all. The two Mistral models on Scaleway (2026-10-29) stand in for Mistral's own
 *   API, which needs a monthly plan; its row stays for when the owner takes one.
 */
export const FORMS: Record<string, Form> = {
  'mistral:mistral-small-2603': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'high'],
    streamUsage: false,
  },
  'scaleway:qwen3.5-397b-a17b': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'low', 'medium', 'high'],
    streamUsage: true,
  },
  'scaleway:qwen3-235b-a22b-instruct-2507': {
    context: 'part',
    strict: true,
    reasoningEfforts: null,
    streamUsage: true,
  },
  'scaleway:gemma-4-26b-a4b-it': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'low', 'medium', 'high'],
    streamUsage: true,
  },
  'scaleway:gpt-oss-120b': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['low', 'medium', 'high'],
    streamUsage: true,
  },
  'scaleway:mistral-small-3.2-24b-instruct-2506': {
    context: 'part',
    strict: true,
    reasoningEfforts: null,
    streamUsage: true,
  },
  'scaleway:mistral-medium-3.5-128b': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'high'],
    streamUsage: true,
  },
};

export const DEFAULT_FORM: Form = { context: 'part', strict: true, reasoningEfforts: null, streamUsage: true };

/** The fields a host may stream its model's reasoning in: kept on the assistant message as returned. */
export const REASONING_FIELDS = ['reasoning_content', 'reasoning'] as const;
