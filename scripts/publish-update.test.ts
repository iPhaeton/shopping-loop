import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  UsageError,
  bundleProblems,
  exportEnvProblems,
  parseArguments,
  projectRef,
  strippedEnv,
} from './publish-update.mjs';

const CONFIG = readFileSync(path.join(__dirname, '..', 'supabase', 'config.toml'), 'utf8');
const REFS = { staging: projectRef(CONFIG, 'staging'), production: projectRef(CONFIG, 'production') };

describe('parseArguments', () => {
  it('maps each channel to its EAS environment', () => {
    expect(parseArguments(['staging', '--message', 'Fix'])).toEqual({
      channel: 'staging',
      environment: 'preview',
      message: 'Fix',
      dryRun: false,
      rollout: undefined,
    });
    expect(parseArguments(['production', '--message', 'Fix', '--dry-run', '--rollout', '50'])).toEqual({
      channel: 'production',
      environment: 'production',
      message: 'Fix',
      dryRun: true,
      rollout: 50,
    });
  });

  it.each([
    ['no message', ['staging']],
    ['an empty message', ['staging', '--message', '  ']],
    ['an unknown channel', ['prod', '--message', 'Fix']],
    ['no channel', ['--message', 'Fix']],
    ['two channels', ['staging', 'production', '--message', 'Fix']],
    ['a rollout of 0', ['staging', '--message', 'Fix', '--rollout', '0']],
    ['a rollout of 101', ['staging', '--message', 'Fix', '--rollout', '101']],
    ['a rollout that is not a number', ['staging', '--message', 'Fix', '--rollout', 'abc']],
    ['a fractional rollout', ['staging', '--message', 'Fix', '--rollout', '12.5']],
    ['an unknown flag', ['staging', '--message', 'Fix', '--force']],
  ])('refuses %s', (_, argv) => {
    expect(() => parseArguments(argv)).toThrow(UsageError);
  });
});

describe('projectRef', () => {
  it('reads two different refs from supabase/config.toml', () => {
    expect(REFS.staging).toMatch(/^[a-z0-9]{20}$/);
    expect(REFS.production).toMatch(/^[a-z0-9]{20}$/);
    expect(REFS.staging).not.toBe(REFS.production);
  });

  it('stops at the next table', () => {
    const text = '[remotes.staging]\n\n[remotes.staging.auth]\nproject_id = "nottheref"\n';
    expect(() => projectRef(text, 'staging')).toThrow('no project_id');
  });

  it('refuses a remote that is not there', () => {
    expect(() => projectRef(CONFIG, 'preview')).toThrow('no [remotes.preview]');
  });
});

describe('strippedEnv', () => {
  it('drops every EXPO_PUBLIC_ value and turns .env off', () => {
    const env = strippedEnv({
      PATH: '/usr/bin',
      EXPO_PUBLIC_SUPABASE_URL_CLOUD: `https://${REFS.staging}.supabase.co`,
      EXPO_PUBLIC_SUPABASE_TARGET: 'local',
      EXPO_NO_DOTENV: '0',
    });
    expect(env).toEqual({ PATH: '/usr/bin', EXPO_NO_DOTENV: '1' });
  });
});

describe('exportEnvProblems', () => {
  const good = {
    EXPO_NO_DOTENV: '1',
    EXPO_PUBLIC_SUPABASE_TARGET: 'cloud',
    EXPO_PUBLIC_SUPABASE_URL_CLOUD: `https://${REFS.production}.supabase.co/`,
    EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD: 'sb_publishable_x',
  };

  it('accepts the channel pair, trailing slash or not', () => {
    expect(exportEnvProblems(good, REFS.production)).toEqual([]);
  });

  it('refuses the other channel, a local target, a missing key and a readable .env', () => {
    expect(exportEnvProblems(good, REFS.staging)).toHaveLength(1);
    expect(exportEnvProblems({ ...good, EXPO_PUBLIC_SUPABASE_TARGET: undefined }, REFS.production)).toHaveLength(1);
    expect(exportEnvProblems({ ...good, EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD: '' }, REFS.production)).toHaveLength(1);
    expect(exportEnvProblems({ ...good, EXPO_NO_DOTENV: undefined }, REFS.production)).toHaveLength(1);
  });
});

describe('bundleProblems', () => {
  /** Every bundle holds production's ref, through PRODUCTION_URL. */
  const withCloud = (ref: string) => `x"https://${REFS.production}.supabase.co"x"https://${ref}.supabase.co"x`;

  it('passes a staging bundle, which holds production’s ref too', () => {
    expect(bundleProblems(withCloud(REFS.staging), 'staging', REFS)).toEqual([]);
  });

  it('passes a production bundle', () => {
    expect(bundleProblems(withCloud(REFS.production), 'production', REFS)).toEqual([]);
  });

  it('fails a production bundle holding staging’s ref', () => {
    expect(bundleProblems(withCloud(REFS.staging), 'production', REFS)).toEqual([`it holds staging's ref ${REFS.staging}`]);
  });

  it('fails a staging bundle without staging’s ref', () => {
    expect(bundleProblems(withCloud(REFS.production), 'staging', REFS)).toEqual([`it does not hold staging's ref ${REFS.staging}`]);
  });

  it('fails a bundle holding the local port', () => {
    const bundle = `${withCloud(REFS.staging)}"http://127.0.0.1:54321"`;
    expect(bundleProblems(bundle, 'staging', REFS)).toEqual(["it holds :54321, the local stack's port"]);
  });
});
