import { describe, it, expect } from 'vitest';
import { firstValueFrom, of, throwError } from 'rxjs';

import { loadConfig, setConfigProvider } from '@/config/loader';

describe('Config Loader', () => {
  it('should throw when config dir does not exist', async () => {
    const provider = {
      name: 'test',
      load: (_dir: string) => {
        return throwError(() => new Error('Config dir not found'));
      },
    };
    setConfigProvider(provider);

    try {
      await firstValueFrom(loadConfig('./non-existent-dir'));
      expect.fail('Should have thrown');
    } catch (error: unknown) {
      expect((error as Error).message).toContain('Config dir not found');
    }
  });

  it('should load config from provider', async () => {
    const mockConfig = {
      global: {
        nodeVersion: '20',
        transport: {
          type: 'ssh' as const,
          host: 'localhost',
          port: 22,
          username: 'root',
        },
      },
      apps: {
        api: { installPath: '/opt/api' },
      },
    };

    const provider = {
      name: 'test',
      load: (_dir: string) => of(mockConfig),
    };
    setConfigProvider(provider);

    const config = await firstValueFrom(loadConfig('./test-config'));
    expect(config.global?.nodeVersion).toBe('20');
    expect(config.apps?.api?.installPath).toBe('/opt/api');
  });
});
