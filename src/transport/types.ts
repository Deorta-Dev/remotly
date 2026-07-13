import type { Observable } from 'rxjs';

import type { TransportConfig, ExecOptions, ExecResult } from '@/core/types';

export interface Transport {
  readonly name: string;
  connect: (config: TransportConfig) => Observable<void>;
  disconnect: () => Observable<void>;
  exec: (command: string, opts?: ExecOptions) => Observable<string>;
  execSafe: (command: string, opts?: ExecOptions) => Observable<ExecResult>;
  uploadDirectory: (local: string, remote: string) => Observable<void>;
  uploadFile: (local: string, remote: string) => Observable<void>;
  exists: (remotePath: string) => Observable<boolean>;
}
