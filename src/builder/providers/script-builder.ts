import * as childProcess from 'node:child_process';

import { Observable } from 'rxjs';

import type { BuildOptions, BuildResult } from '@/core/types';
import { BuildError } from '@/core/errors';
import type { BuildProvider } from '@/builder/types';

export const scriptBuilder = (buildScript?: string): BuildProvider => ({
  name: 'script',
  build: (appName: string, options: BuildOptions) => {
    const script = buildScript ?? `npm run build -- ${appName}`;

    return new Observable<BuildResult>((subscriber) => {
      const startTime = Date.now();
      const child = childProcess.spawn(script, [], {
        cwd: options.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: true,
        env: { ...process.env, APP_NAME: appName },
      });

      let stderr = '';

      child.stdout?.on('data', () => {
        /* forwarding */
      });

      child.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        const duration = Date.now() - startTime;
        if (code === 0) {
          subscriber.next({ success: true, duration });
          subscriber.complete();
        } else {
          subscriber.error(
            new BuildError(
              `Script build failed for ${appName}: ${stderr.trim() || 'Unknown error'}`,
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
