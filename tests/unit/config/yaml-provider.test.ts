import { describe, it, expect } from 'vitest';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';

import { firstValueFrom } from 'rxjs';

import { yamlConfigProvider } from '@/config/providers/yaml-provider';

describe('yamlConfigProvider', () => {
  it('should return empty config when directory is empty', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remotly-test-'));
    const provider = yamlConfigProvider();
    const result = await firstValueFrom(provider.load(tmpDir));
    expect(result).toEqual({ global: {}, apps: {} });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('should load global.yml', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remotly-test-'));
    fs.writeFileSync(
      path.join(tmpDir, 'global.yml'),
      `global:
  nodeVersion: "20"
  transport:
    type: ssh
    host: example.com
    port: 22
    username: root
apps:
  api:
    installPath: /opt/api
`,
    );

    const provider = yamlConfigProvider();
    const result = await firstValueFrom(provider.load(tmpDir));
    expect(result.global?.nodeVersion).toBe('20');
    expect(result.apps?.api?.installPath).toBe('/opt/api');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
