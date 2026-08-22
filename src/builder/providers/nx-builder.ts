import * as path from 'node:path';
import * as fs from 'node:fs';
import * as childProcess from 'node:child_process';

import { Observable } from 'rxjs';

import type { BuildOptions, BuildResult } from '@/core/types';
import { BuildError } from '@/core/errors';
import type { BuildProvider } from '@/builder/types';
import { resolvePm } from '@/utils/platform';

const resolveNxBin = (cwd: string): string => {
  const localBin = path.join(cwd, 'node_modules', '.bin', 'nx');
  try {
    if (fs.existsSync(localBin)) return localBin;
  } catch {
    /* ignore */
  }
  return 'nx';
};

export const nxBuilder = (): BuildProvider => ({
  name: 'nx',
  build: (appName: string, options: BuildOptions) => {
    return new Observable<BuildResult>((subscriber) => {
      const nxBin = resolveNxBin(options.cwd);
      const args = ['build', appName];

      if (options.configuration) {
        args.push('--configuration', options.configuration);
      }
      /*
      if (options.target) {
        args.push('--target', options.target);
      }
      */
      if (options.extraArgs?.length) {
        args.push(...options.extraArgs);
      }

      const startTime = Date.now();
      const child = childProcess.spawn(nxBin, args, {
        cwd: options.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: true,
      });

      let combinedOutput = '';

      child.stdout?.on('data', (data: Buffer) => {
        combinedOutput += data.toString();
      });

      child.stderr?.on('data', (data: Buffer) => {
        combinedOutput += data.toString();
      });

      child.on('close', (code) => {
        const duration = Date.now() - startTime;
        if (code === 0) {
          subscriber.next({ success: true, duration });
          subscriber.complete();
        } else {
          subscriber.error(
            new BuildError(
              `Build failed for ${appName} (code ${code}): ${combinedOutput.trim() || 'Unknown error'}`,
            ),
          );
        }
      });

      child.on('error', (error) => {
        subscriber.error(new BuildError(`Build process error: ${error.message}`));
      });
    });
  },
});
