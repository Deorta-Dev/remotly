import * as path from 'node:path';

import { of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import type { ScannedApp, AppKind } from '@/core/types';
import { ScannerError } from '@/core/errors';
import { findFiles, fileExists, readFile } from '@/utils/file';
import type { Scanner } from '@/scanner/types';

interface NxProjectJson {
  root?: string;
  projectType?: string;
  targets?: Record<string, { outputs?: string[]; options?: Record<string, string> }>;
}

const detectAppKind = (projectJson: NxProjectJson, root: string): AppKind => {
  const pkgPath = path.join(root, 'package.json');
  if (!fileExists(pkgPath)) return 'unknown';

  try {
    const pkg = JSON.parse(readFile(pkgPath)) as Record<string, unknown>;
    const deps = {
      ...(pkg.dependencies as Record<string, string> ?? {}),
      ...(pkg.devDependencies as Record<string, string> ?? {}),
    };

    if (deps['@nestjs/core']) return 'nestjs';
    if (deps['next']) return 'next';
    if (deps['@angular/core']) return 'angular';
    if (deps['react'] || deps['react-dom']) return 'react';
    if (deps['express'] || deps['koa']) return 'node';
  } catch {
    /* ignore parse errors */
  }

  return 'node';
};

const resolveOutDir = (projectJson: NxProjectJson): string => {
  const buildTargets = ['build', 'build-web', 'build-server'];
  for (const target of buildTargets) {
    const t = projectJson.targets?.[target];
    if (t?.options?.outputPath) return t.options.outputPath;
    if (t?.outputs?.[0]) return t.outputs[0];
  }
  return 'dist';
};

const scanProjectJson = (filePath: string): ScannedApp | null => {
  try {
    const content = readFile(filePath);
    const projectJson = JSON.parse(content) as NxProjectJson;
    const root = path.dirname(filePath);
    const projectName = path.basename(root);

    if (!projectJson.projectType) return null;

    const kind = detectAppKind(projectJson, root);
    const outDir = resolveOutDir(projectJson);

    return {
      name: projectName,
      root,
      outDir,
      kind,
      metadata: { nxProjectType: projectJson.projectType },
    };
  } catch {
    return null;
  }
};

export const nxScanner = (): Scanner => ({
  name: 'nx',
  scan: (rootDir: string) => {
    const projectJsonFiles = findFiles(rootDir, 'project.json');

    if (projectJsonFiles.length === 0) {
      return of([]);
    }

    const apps: ScannedApp[] = [];

    for (const file of projectJsonFiles) {
      const app = scanProjectJson(file);
      if (app) {
        apps.push(app);
      }
    }

    return of(apps);
  },
});
