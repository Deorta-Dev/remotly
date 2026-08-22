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
    readyTimeout: config.readyTimeout ?? 60000, // Increased from 10s to 60s
    keepaliveInterval: config.keepaliveInterval ?? 5000, // More aggressive: from 10s to 5s
    keepaliveCountMax: 10, // Added to be more resilient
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

      const maxRetries = 3;
      let attempt = 0;

      const tryConnect = (subscriber: any) => {
        attempt++;
        client = new NodeSSH();
        const sshConfig = createSshConfig(config);

        client
          .connect(sshConfig)
          .then(() => {
            subscriber.next();
            subscriber.complete();
          })
          .catch((error: Error) => {
            if (attempt < maxRetries) {
              const delay = attempt * 2000;
              setTimeout(() => tryConnect(subscriber), delay);
            } else {
              client = null;
              subscriber.error(
                new ConnectionError(`SSH connection failed after ${maxRetries} attempts: ${error.message}`),
              );
            }
          });
      };

      return new Observable<void>((subscriber) => {
        tryConnect(subscriber);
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
      const maxRetries = 2;
      let attempt = 0;

      const runExec = (subscriber: any) => {
        attempt++;
        ssh
          .execCommand(command, {
            cwd: opts?.cwd,
            onStdout: (chunk: Buffer) => {
              const str = chunk.toString();
              if (opts?.onStdout) opts.onStdout(str);
              subscriber.next(str);
            },
            onStderr: (chunk: Buffer) => {
              const str = chunk.toString();
              if (opts?.onStderr) opts.onStderr(str);
              subscriber.next(str);
            },
          })
          .then((result) => {
            if (result.code !== 0 && result.code !== null) {
              subscriber.error(
                new TransportError(
                  `Command failed with code ${result.code}: ${result.stderr}`,
                ),
              );
            } else {
              subscriber.complete();
            }
          })
          .catch((error: Error) => {
            if (attempt <= maxRetries && error.message.includes('SSH exec failed')) {
              runExec(subscriber);
            } else {
              subscriber.error(new TransportError(`SSH exec failed: ${error.message}`));
            }
          });
      };

      return new Observable<string>((subscriber) => {
        runExec(subscriber);
      });
    },

    execSafe: (command: string, opts?: ExecOptions) => {
      const ssh = getClient();
      const maxRetries = 2;
      let attempt = 0;

      const runExecSafe = (subscriber: any) => {
        attempt++;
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
            if (attempt <= maxRetries && error.message.includes('SSH exec failed')) {
              runExecSafe(subscriber);
            } else {
              subscriber.next({
                code: -1,
                stdout: '',
                stderr: error.message,
              });
              subscriber.complete();
            }
          });
      };

      return new Observable<ExecResult>((subscriber) => {
        runExecSafe(subscriber);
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
