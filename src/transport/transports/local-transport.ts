import * as fs from 'node:fs';
import * as path from 'node:path';
import * as childProcess from 'node:child_process';

import { Observable } from 'rxjs';

import type { TransportConfig, LocalTransportConfig, ExecOptions, ExecResult } from '@/core/types';
import { TransportError } from '@/core/errors';
import { resolveTilde } from '@/utils/helpers';
import type { Transport } from '@/transport/types';

const execLocal = (command: string, opts?: ExecOptions): Observable<string> => {
  return new Observable<string>((subscriber) => {
    const child = childProcess.exec(
      command,
      {
        cwd: opts?.cwd,
        timeout: opts?.timeout,
        maxBuffer: 10 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (opts?.onStdout && stdout) opts.onStdout(stdout);
        if (opts?.onStderr && stderr) opts.onStderr(stderr);

        if (error) {
          subscriber.error(new TransportError(`Local exec failed: ${error.message}`));
        } else {
          subscriber.next(stdout ?? '');
          subscriber.complete();
        }
      },
    );
  });
};

export const localTransport = (): Transport => ({
  name: 'local',

  connect: (_config: TransportConfig) => {
    return new Observable<void>((subscriber) => {
      subscriber.next();
      subscriber.complete();
    });
  },

  disconnect: () => {
    return new Observable<void>((subscriber) => {
      subscriber.next();
      subscriber.complete();
    });
  },

  exec: (command: string, opts?: ExecOptions) => {
    return execLocal(command, opts);
  },

  execSafe: (command: string, opts?: ExecOptions) => {
    return new Observable<ExecResult>((subscriber) => {
      childProcess.exec(
        command,
        { cwd: opts?.cwd, timeout: opts?.timeout },
        (error, stdout, stderr) => {
          subscriber.next({
            code: error ? (Number((error as NodeJS.ErrnoException).code) || 1) : 0,
            stdout: stdout ?? '',
            stderr: stderr ?? '',
          });
          subscriber.complete();
        },
      );
    });
  },

  uploadDirectory: (local: string, remote: string) => {
    return new Observable<void>((subscriber) => {
      try {
        const resolvedLocal = resolveTilde(local);
        const resolvedRemote = resolveTilde(remote);

        if (!fs.existsSync(resolvedLocal)) {
          subscriber.error(
            new TransportError(`Local directory not found: ${resolvedLocal}`),
          );
          return;
        }

        fs.mkdirSync(resolvedRemote, { recursive: true });

        const entries = fs.readdirSync(resolvedLocal);
        for (const entry of entries) {
          const srcPath = path.join(resolvedLocal, entry);
          const dstPath = path.join(resolvedRemote, entry);
          const stat = fs.statSync(srcPath);

          if (stat.isDirectory()) {
            fs.cpSync(srcPath, dstPath, { recursive: true });
          } else {
            fs.copyFileSync(srcPath, dstPath);
          }
        }

        subscriber.next();
        subscriber.complete();
      } catch (error) {
        subscriber.error(
          new TransportError(
            `Local copy failed: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      }
    });
  },

  uploadFile: (local: string, remote: string) => {
    return new Observable<void>((subscriber) => {
      try {
        const resolvedLocal = resolveTilde(local);
        const resolvedRemote = resolveTilde(remote);

        if (!fs.existsSync(resolvedLocal)) {
          subscriber.error(new TransportError(`Local file not found: ${resolvedLocal}`));
          return;
        }

        fs.mkdirSync(path.dirname(resolvedRemote), { recursive: true });
        fs.copyFileSync(resolvedLocal, resolvedRemote);

        subscriber.next();
        subscriber.complete();
      } catch (error) {
        subscriber.error(
          new TransportError(
            `File copy failed: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      }
    });
  },

  exists: (remotePath: string) => {
    return new Observable<boolean>((subscriber) => {
      try {
        subscriber.next(fs.existsSync(resolveTilde(remotePath)));
        subscriber.complete();
      } catch {
        subscriber.next(false);
        subscriber.complete();
      }
    });
  },
});
