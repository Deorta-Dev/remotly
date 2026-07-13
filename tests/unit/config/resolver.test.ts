import { describe, it, expect } from 'vitest';

import { deepMerge, resolveAppConfig } from '@/config/resolver';

describe('deepMerge', () => {
  it('should merge two flat objects', () => {
    const result = deepMerge({ a: 1, b: 2 }, { b: 3, c: 4 });
    expect(result).toEqual({ a: 1, b: 3, c: 4 });
  });

  it('should deep merge nested objects', () => {
    const result = deepMerge(
      { build: { enabled: true, target: 'build' } },
      { build: { configuration: 'production' } },
    );
    expect(result).toEqual({
      build: { enabled: true, target: 'build', configuration: 'production' },
    });
  });

  it('should skip undefined values', () => {
    const result = deepMerge({ a: 1 }, { a: undefined, b: 2 });
    expect(result).toEqual({ a: 1, b: 2 });
  });

  it('should return empty object for no inputs', () => {
    const result = deepMerge();
    expect(result).toEqual({});
  });
});

describe('resolveAppConfig', () => {
  const scannedApp = {
    name: 'api',
    root: '/project/apps/api',
    outDir: 'dist',
    kind: 'nestjs' as const,
  };

  it('should resolve with defaults and merge app config', () => {
    const configFile = {
      global: {
        nodeVersion: '20',
        transport: {
          type: 'ssh' as const,
          host: 'server.com',
          port: 22,
          username: 'deploy',
        },
        installPath: '/opt/{appName}',
      },
      apps: {
        api: {
          env: { PORT: '3000' },
        },
      },
    };

    const result = resolveAppConfig('api', configFile, scannedApp);
    expect(result.appName).toBe('api');
    expect(result.nodeVersion).toBe('20');
    expect(result.installPath).toBe('/opt/api');
    expect(result.env.PORT).toBe('3000');
    expect(result.outDir).toBe('dist');
  });

  it('should apply service prefix', () => {
    const configFile = {
      global: {
        servicePrefix: 'prod',
        transport: { type: 'ssh' as const, host: 'h', port: 22, username: 'u' },
      },
    };

    const result = resolveAppConfig('api', configFile, scannedApp);
    expect(result.serviceName).toBe('prod-api');
  });
});
