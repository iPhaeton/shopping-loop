import { readSettings } from '../protocol/index.ts';
import { LOCAL_SUPABASE_URL } from './constants.ts';
import { fakeAdapter } from './fake/index.ts';
import { adapterFor, overrideFor, quarantinedSettings } from './index.ts';
import type { ModelAdapter } from './types.ts';

const CLOUD = 'https://gvosanjceygakbubjfkv.supabase.co';
const KEYS = {
  CHAT_ANTHROPIC_API_KEY: 'a',
  CHAT_MISTRAL_API_KEY: 'm',
  CHAT_SCALEWAY_API_KEY: 's',
  CHAT_SCALEWAY_BASE_URL: 'https://api.scaleway.ai/project/v1',
};

const settings = (env: Record<string, string>) => readSettings((name) => env[name])!;

/** A factory per provider that names itself, so a test sees which adapter the settings picked. */
const named = (provider: string) =>
  jest.fn((s: { model: string }): ModelAdapter => ({ id: `${provider}:${s.model}` }) as ModelAdapter);
const factories = {
  anthropic: named('anthropic'),
  mistral: named('mistral'),
  scaleway: named('scaleway'),
  fake: fakeAdapter,
};

// Task 36 step 7b: the quarantined model's settings, as `chat/index.ts` builds its adapter.
describe('quarantinedSettings', () => {
  const quarantinedId = (env: Record<string, string>, header: string | null = null) => {
    const configured = settings({ ...KEYS, SUPABASE_URL: LOCAL_SUPABASE_URL, ...env });
    const turn = overrideFor(configured, { model: header, effort: null })!;
    return adapterFor(quarantinedSettings(turn), factories)?.id ?? null;
  };

  it('runs CHAT_QUARANTINED_MODEL when set, on the same provider and effort', () => {
    expect(quarantinedId({ CHAT_MODEL: 'claude-sonnet-5-5', CHAT_QUARANTINED_MODEL: 'claude-haiku-5-5' })).toBe('anthropic:claude-haiku-5-5');
    const configured = settings({ ...KEYS, CHAT_EFFORT: 'medium', CHAT_QUARANTINED_MODEL: 'claude-haiku-5-5' });
    expect(quarantinedSettings(configured)).toEqual({ ...configured, model: 'claude-haiku-5-5' });
  });

  it('runs the turn’s own main model when unset: CHAT_MODEL, or the x-chat-model override', () => {
    expect(quarantinedId({ CHAT_MODEL: 'claude-sonnet-5-5' })).toBe('anthropic:claude-sonnet-5-5');
    expect(quarantinedId({})).toBe('anthropic:claude-haiku-5-5');
    // A run that names Haiku by the header asks Haiku, whatever CHAT_MODEL says.
    expect(quarantinedId({ CHAT_MODEL: 'claude-sonnet-5-5' }, 'anthropic:claude-haiku-5-5')).toBe('anthropic:claude-haiku-5-5');
  });

  it('runs no model without a price', () => {
    expect(quarantinedId({ CHAT_QUARANTINED_MODEL: 'claude-unknown-1' })).toBeNull();
  });
});

describe('overrideFor', () => {
  const local = settings({ ...KEYS, SUPABASE_URL: LOCAL_SUPABASE_URL });

  it('honours x-chat-model and x-chat-effort on the local stack', () => {
    const next = overrideFor(local, { model: 'mistral:mistral-small-2603', effort: 'high' })!;
    expect(next).toEqual(expect.objectContaining({ provider: 'mistral', model: 'mistral-small-2603', effort: 'high' }));
    expect(overrideFor(local, { model: 'anthropic:claude-opus-5-5', effort: null })).toEqual(
      expect.objectContaining({ provider: 'anthropic', model: 'claude-opus-5-5', effort: 'low' })
    );
  });

  it('changes nothing with neither header', () => {
    expect(overrideFor(local, { model: null, effort: null })).toBe(local);
  });

  it('ignores both headers when SUPABASE_URL is a cloud project’s', () => {
    const cloud = settings({ ...KEYS, SUPABASE_URL: CLOUD });
    expect(overrideFor(cloud, { model: 'anthropic:claude-opus-5-5', effort: 'high' })).toBe(cloud);
    expect(overrideFor(cloud, { model: 'nothing:priced', effort: 'max' })).toBe(cloud);
    const unset = settings(KEYS);
    expect(overrideFor(unset, { model: 'mistral:mistral-small-2603', effort: 'medium' })).toBe(unset);
  });

  it.each([
    ['a model with no price', { model: 'anthropic:claude-opus-4-8', effort: null }],
    ['a model with no provider', { model: 'claude-opus-5-5', effort: null }],
    ['an empty provider', { model: ':claude-opus-5-5', effort: null }],
    ['the fake, which has no price', { model: 'fake:scripted', effort: null }],
    ['an effort the eval does not use', { model: null, effort: 'max' }],
    ['an unknown effort', { model: null, effort: 'none' }],
  ])('refuses %s', (_, override) => {
    expect(overrideFor(local, override)).toBeNull();
  });

  it('picks the adapter from the provider:model prefix', () => {
    const pick = (model: string) => adapterFor(overrideFor(local, { model, effort: null })!, factories)?.id;
    expect(pick('mistral:mistral-small-2603')).toBe('mistral:mistral-small-2603');
    expect(pick('anthropic:claude-haiku-5-5')).toBe('anthropic:claude-haiku-5-5');
  });
});

describe('adapterFor, the open-weight hosts', () => {
  it('runs a priced Mistral model with its key', () => {
    expect(adapterFor(settings({ ...KEYS, CHAT_PROVIDER: 'mistral', CHAT_MODEL: 'mistral-small-2603' }), factories)?.id).toBe(
      'mistral:mistral-small-2603'
    );
  });

  it.each([
    ['Mistral with no key', { CHAT_PROVIDER: 'mistral', CHAT_MODEL: 'mistral-small-2603' }],
    ['a Mistral model with no price', { ...KEYS, CHAT_PROVIDER: 'mistral', CHAT_MODEL: 'mistral-large-2512' }],
    ['Scaleway with no key', { CHAT_SCALEWAY_BASE_URL: KEYS.CHAT_SCALEWAY_BASE_URL, CHAT_PROVIDER: 'scaleway', CHAT_MODEL: 'x' }],
    ['Scaleway with no address', { CHAT_SCALEWAY_API_KEY: 's', CHAT_PROVIDER: 'scaleway', CHAT_MODEL: 'x' }],
    ['a Scaleway model with no price', { ...KEYS, CHAT_PROVIDER: 'scaleway', CHAT_MODEL: 'llama-3.3-70b-instruct' }],
  ])('refuses %s', (_, env) => {
    expect(adapterFor(settings(env), factories)).toBeNull();
  });
});
