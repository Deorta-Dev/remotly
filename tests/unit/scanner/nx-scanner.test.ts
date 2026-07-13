import { describe, it, expect } from 'vitest';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';

import { firstValueFrom } from 'rxjs';

import { nxScanner } from '@/scanner/scanners/nx-scanner';

describe('nxScanner', () => {
  it('should return empty array if no project.json found', async () => {
    const scanner = nxScanner();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remotly-test-'));
    const result = await firstValueFrom(scanner.scan(tmpDir));
    expect(result).toEqual([]);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('should detect nestjs app kind', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remotly-test-'));
    const appsDir = path.join(tmpDir, 'apps', 'api');
    fs.mkdirSync(appsDir, { recursive: true });

    fs.writeFileSync(
      path.join(appsDir, 'project.json'),
      JSON.stringify({
        projectType: 'application',
        targets: {
          build: { options: { outputPath: 'dist/apps/api' } },
        },
      }),
    );

    fs.writeFileSync(
      path.join(appsDir, 'package.json'),
      JSON.stringify({
        name: 'api',
        dependencies: { '@nestjs/core': '^10.0.0' },
      }),
    );

    const scanner = nxScanner();
    const result = await firstValueFrom(scanner.scan(tmpDir));
    expect(result).toHaveLength(1);
    expect(result[0]!.kind).toBe('nestjs');
    expect(result[0]!.outDir).toBe('dist/apps/api');

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
