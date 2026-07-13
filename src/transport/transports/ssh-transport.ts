import * as path from 'node:path';

import { Observable } from 'rxjs';
import { NodeSSH } from 'node-ssh';

import type { TransportConfig, SshTransportConfig, ExecOptions, ExecResult } from '@/core/types';
import { ConnectionError, TransportError } from '@/core/errors';
import { resolveTilde } from '@/utils/helpers';
import type { Transport } from '@/transport/types';

const createSshConfig = (config: SshTransportConfig) => {
  const sshConfig: Record<string, unknown> = {
    host: config.host,
    port: config.port,
    username: config.username,
    readyTimeout: config.readyTimeout ?? 10000,
    keepaliveInterval: config.keepaliveInterval ?? 10000,
  };

  if (config.privateKeyPath) {
    sshConfig.privateKeyPath = resolveTilde(config.privateKeyPath);
  }
  if (config.password) {
    sshConfig.password = config.password;
  }
  if (config.passphrase) {
    sshConfig.passphrase = config.passphrase;
  }

  return sshConfig;
};

export const sshTransport = (): Transport => {
  let client: NodeSSH | null = null;

  const getClient = (): NodeSSH => {
    if (!client) throw new TransportError('SSH not connected. Call connect() first.');
    return client;
  };

  return {
    name: 'ssh',

    connect: (config: TransportConfig) => {
      if (config.type !== 'ssh') {
        return new Observable<void>((subscriber) => {
          subscriber.error(new ConnectionError('Invalid transport type for SSH'));
        });
      }

      return new Observable<void>((subscriber) => {
        client = new NodeSSH();
        const sshConfig = createSshConfig(config);

        client
          .connect(sshConfig)
          .then(() => {
            subscriber.next();
            subscriber.complete();
          })
          .catch((error: Error) => {
            client = null;
            subscriber.error(
              new ConnectionError(`SSH connection failed: ${error.message}`),
            );
          });
      });
    },

    disconnect: () => {
      return new Observable<void>((subscriber) => {
        if (client) {
          client.dispose();
          client = null;
        }
        subscriber.next();
        subscriber.complete();
      });
    },

    exec: (command: string, opts?: ExecOptions) => {
      const ssh = getClient();
      return new Observable<string>((subscriber) => {
        ssh
          .execCommand(command, {
            cwd: opts?.cwd,
            onStdout: (chunk: Buffer) => {
              if (opts?.onStdout) opts.onStdout(chunk.toString());
            },
            onStderr: (chunk: Buffer) => {
              if (opts?.onStderr) opts.onStderr(chunk.toString());
            },
          })
          .then((result) => {
            subscriber.next(result.stdout ?? '');
            subscriber.complete();
          })
          .catch((error: Error) => {
            subscriber.error(new TransportError(`SSH exec failed: ${error.message}`));
          });
      });
    },

    execSafe: (command: string, opts?: ExecOptions) => {
      const ssh = getClient();
      return new Observable<ExecResult>((subscriber) => {
        ssh
          .execCommand(command, {
            cwd: opts?.cwd,
          })
          .then((result) => {
            subscriber.next({
              code: result.code ?? -1,
              stdout: result.stdout ?? '',
              stderr: result.stderr ?? '',
            });
            subscriber.complete();
          })
          .catch((error: Error) => {
            subscriber.next({
              code: -1,
              stdout: '',
              stderr: error.message,
            });
            subscriber.complete();
          });
      });
    },

    uploadDirectory: (local: string, remote: string) => {
      const ssh = getClient();
      return new Observable<void>((subscriber) => {
        ssh
          .putDirectory(local, remote, {
            recursive: true,
            tick: (_localPath: string, _remotePath: string, error: Error | null) => {
              if (error) {
                subscriber.error(
                  new TransportError(`Upload error: ${error.message}`),
                );
              }
            },
          })
          .then((result) => {
            if (result) {
              subscriber.next();
              subscriber.complete();
            } else {
              subscriber.error(
                new TransportError(`Failed to upload directory: ${local} -> ${remote}`),
              );
            }
          })
          .catch((error: Error) => {
            subscriber.error(
              new TransportError(`Upload error: ${error.message}`),
            );
          });
      });
    },

    uploadFile: (local: string, remote: string) => {
      const ssh = getClient();
      return new Observable<void>((subscriber) => {
        ssh
          .putFile(local, remote)
          .then(() => {
            subscriber.next();
            subscriber.complete();
          })
          .catch((error: Error) => {
            subscriber.error(
              new TransportError(`File upload error: ${error.message}`),
            );
          });
      });
    },

    exists: (remotePath: string) => {
      const ssh = getClient();
      return new Observable<boolean>((subscriber) => {
        ssh
          .execCommand(`test -e "${remotePath}" && echo "exists" || echo "not_exists"`)
          .then((result) => {
            subscriber.next(result.stdout?.trim() === 'exists');
            subscriber.complete();
          })
          .catch(() => {
            subscriber.next(false);
            subscriber.complete();
          });
      });
    },
  };
};
