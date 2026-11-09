import { describe, expect, it } from 'vitest';

import {
  missingBuildEnv,
  missingBuildEnvMessage,
  type BuildEnvSpec,
} from './required-build-env.js';

const SPEC: BuildEnvSpec = {
  API_URL: 'the /v1 rewrite',
  DASHBOARD_URL: 'where "Start selling, free" points',
};

const complete = { API_URL: 'https://api.example.com', DASHBOARD_URL: 'https://app.example.com' };

describe('the build-time settings guard', () => {
  it('passes when every setting is present', () => {
    expect(missingBuildEnv(SPEC, complete)).toEqual([]);
  });

  it('names an absent setting', () => {
    expect(missingBuildEnv(SPEC, { API_URL: 'https://api.example.com' })).toEqual([
      'DASHBOARD_URL',
    ]);
  });

  it('treats a blank value as absent, because a blank value is not a value', () => {
    expect(missingBuildEnv(SPEC, { ...complete, DASHBOARD_URL: '   ' })).toEqual(['DASHBOARD_URL']);
    expect(missingBuildEnv(SPEC, { ...complete, API_URL: '' })).toEqual(['API_URL']);
  });

  it('reports every absent setting at once, not one per build', () => {
    expect(missingBuildEnv(SPEC, {})).toEqual(['API_URL', 'DASHBOARD_URL']);
  });

  it('ignores settings the app does not require', () => {
    expect(missingBuildEnv(SPEC, { ...complete, LEGAL_ENTITY_NAME: undefined })).toEqual([]);
  });

  it('says which app, which setting, and what it would have broken', () => {
    const message = missingBuildEnvMessage('The storefront', SPEC, ['DASHBOARD_URL']);

    expect(message).toContain('The storefront');
    expect(message).toContain('DASHBOARD_URL');
    expect(message).toContain('Start selling, free');
    expect(message).toContain('.env');
  });

  it('writes "this setting" for one and "these settings" for more', () => {
    expect(missingBuildEnvMessage('x', SPEC, ['API_URL'])).toContain('this setting');
    expect(missingBuildEnvMessage('x', SPEC, ['API_URL', 'DASHBOARD_URL'])).toContain(
      'these settings',
    );
  });
});
