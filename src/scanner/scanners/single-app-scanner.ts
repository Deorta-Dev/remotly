import * as path from 'node:path';

import { of } from 'rxjs';

import type { ScannedApp, AppKind } from '@/core/types';
import { fileExists, readFile, resolvePackageJson } from '@/utils/file';
import type { Scanner } from '@/scanner/types';

const detectKind = (rootDir: string): AppKind => {
  const pkg = resolvePackageJson(rootDir);
  if (!pkg) return 'unknown';

  const deps = {
    ...(pkg.dependencies as Record<string, string> ?? {}),
    ...(pkg.devDependencies as Record<string, string> ?? {}),
  };

  if (deps['@nestjs/core']) return 'nestjs';
  if (deps['next']) return 'next';
  if (deps['@angular/core']) return 'angular';
  if (deps['react'] || deps['react-dom']) return 'react';
  if (deps['express'] || deps['koa']) return 'node';

  return 'node';
};

const resolveSingleOutDir = (rootDir: string): string => {
  const tsconfigPath = path.join(rootDir, 'tsconfig.json');
  if (fileExists(tsconfigPath)) {
    try {
      const tsconfig = JSON.parse(readFile(tsconfigPath)) as Record<string, unknown>;
      const compilerOptions = tsconfig.compilerOptions as Record<string, unknown> ?? {};
      return (compilerOptions.outDir as string) ?? 'dist';
    } catch {
      /* ignore */
    }
  }
  return 'dist';
};

export const singleAppScanner = (): Scanner => ({
  name: 'single-app',
  scan: (rootDir: string) => {
    const pkg = resolvePackageJson(rootDir);
    if (!pkg) return of([]);

    const pkgName = (pkg.name as string) ?? path.basename(rootDir);
    const kind = detectKind(rootDir);
    const outDir = resolveSingleOutDir(rootDir);

    const app: ScannedApp = {
      name: pkgName,
      root: rootDir,
      outDir,
      kind,
    };

    return of([app]);
  },
});
