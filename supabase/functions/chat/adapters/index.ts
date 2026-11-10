import type { Effort, Settings } from '../protocol/types.ts';
import { priceOf } from '../usage/index.ts';
import { LOCAL_SUPABASE_URL, OVERRIDE_EFFORTS } from './constants.ts';
import type { AdapterFactory, ModelAdapter, Override } from './types.ts';

/**
 * The adapter the settings name, or `null` when they name none that can run here: an unknown
 * provider, a model with no price, a missing key, or the fake anywhere but the local stack. The
 * factories come from `chat/index.ts`, so this module never imports a provider's SDK.
 *
 * `mistral` and `scaleway` are the open-weight hosts behind `openai-compatible.ts` (task 36 step 4),
 * there for the comparison: production stays on Anthropic (D1).
 */
export function adapterFor(
  settings: Settings,
  factories: Record<string, AdapterFactory>
): ModelAdapter | null {
  const priced = priceOf(`${settings.provider}:${settings.model}`) !== null;
  switch (settings.provider) {
    case 'anthropic':
      if (!settings.anthropicKey || !priced) return null;
      break;
    case 'mistral':
      if (!settings.mistralKey || !priced) return null;
      break;
    case 'scaleway':
      if (!settings.scalewayKey || !settings.scalewayBaseUrl || !priced) return null;
      break;
    case 'fake':
      if (settings.supabaseUrl !== LOCAL_SUPABASE_URL) return null;
      break;
    default:
      return null;
  }
  const factory = Object.hasOwn(factories, settings.provider) ? factories[settings.provider] : null;
  return factory ? factory(settings) : null;
}

/**
 * The settings with the eval's override applied (task 36 step 4): `x-chat-model` names a
 * `provider:model` row of `PRICES`, whose prefix picks the adapter, and `x-chat-effort` is `low`,
 * `medium` or `high`. A conversation is then tagged with that model, so its turns stay on it.
 *
 * **Local only**, under the fake's guard: anywhere but the local stack both headers are ignored, so
 * no caller can choose what a cloud project spends on. `null` when a header names no priced model or
 * no such effort, which the function answers with `chat_not_configured`.
 */
export function overrideFor(settings: Settings, override: Override): Settings | null {
  if (settings.supabaseUrl !== LOCAL_SUPABASE_URL) return settings;

  let next = settings;
  if (override.model !== null) {
    const cut = override.model.indexOf(':');
    if (cut < 1 || !priceOf(override.model)) return null;
    next = { ...next, provider: override.model.slice(0, cut), model: override.model.slice(cut + 1) };
  }
  if (override.effort !== null) {
    if (!OVERRIDE_EFFORTS.includes(override.effort)) return null;
    next = { ...next, effort: override.effort as Effort };
  }
  return next;
}

/**
 * The settings the quarantined model runs on (task 36 step 7b, design point 3): `CHAT_QUARANTINED_MODEL`
 * on the same provider and effort, or, unset, the turn's own main model — `CHAT_MODEL`, or the eval's
 * `x-chat-model` override when the request carried one. Called on the settings `overrideFor` gave,
 * so a run that names Haiku by the header asks Haiku. `adapterFor` then refuses a model with no price,
 * as it does the main one.
 */
export function quarantinedSettings(settings: Settings): Settings {
  return { ...settings, model: settings.quarantinedModel ?? settings.model };
}
