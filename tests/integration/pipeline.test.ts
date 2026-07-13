import { describe, it, expect } from 'vitest';
import { firstValueFrom, of } from 'rxjs';

import { createPipelineRunner, createDeployContext, DEFAULT_STEPS } from '@/core/pipeline';
import { localTransport } from '@/transport/transports/local-transport';
import type { DeployConfig, PluginRegistry } from '@/core/types';
import { createPluginRegistry } from '@/core/plugin-registry';

describe('Pipeline Integration', () => {
  const createTestConfig = (overrides: Partial<DeployConfig> = {}): DeployConfig => ({
    transport: { type: 'local', rootDir: '/tmp' },
    appName: 'test-app',
    installPath: '/tmp/test-install',
    serviceName: 'test-app',
    nodeVersion: '20',
    env: { NODE_ENV: 'test' },
    build: {
      enabled: false,
      target: 'build',
      configuration: 'production',
      extraArgs: [],
    },
    packageJsonSource: 'none',
    npmInstallArgs: ['--omit=dev'],
    restartIfRunning: false,
    outDir: 'dist',
    ...overrides,
  });

  it('should run a minimal pipeline with local transport', async () => {
    const transport = localTransport();
    const registry = createPluginRegistry();

    const mockBuilder = {
      name: 'mock',
      build: (_appName: string, _options: any) => of({ success: true }),
    };

    const mockServiceManager = {
      name: 'mock',
      generateServiceFile: (_config: any) => '',
      installService: (_transport: any, _config: any) => of(void 0),
      startService: (_transport: any, _name: string) => of(void 0),
      stopService: (_transport: any, _name: string) => of(void 0),
      restartService: (_transport: any, _name: string) => of(void 0),
      enableService: (_transport: any, _name: string) => of(void 0),
      isActive: (_transport: any, _name: string) => of(true),
      getLogs: (_transport: any, _name: string, _lines?: number) => of(''),
    };

    const mockSecrets = {
      name: 'mock',
      resolve: (_template: string) => of(null),
    };

    // Only run a subset of steps for testing
    const testSteps = DEFAULT_STEPS.filter((s) =>
      ['validate-output', 'verify'].includes(s.name),
    );

    const ctx = createDeployContext({
      appName: 'test-app',
      config: createTestConfig(),
      transport,
      serviceManager: mockServiceManager,
      builder: mockBuilder,
      secrets: mockSecrets,
    });

    const runner = createPipelineRunner(testSteps, {});
    const result = await firstValueFrom(runner.run(ctx));
    expect(result.success).toBe(true);
    expect(result.appName).toBe('test-app');
    expect(result.duration).toBeGreaterThan(0);
  });
});
