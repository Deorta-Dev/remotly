import type { Observable } from 'rxjs';

import type { ServiceConfig, Transport } from '@/core/types';

export interface ServiceManager {
  readonly name: string;
  getType: () => 'systemd' | 'pm2';
  generateServiceFile: (config: ServiceConfig) => string;
  installService: (transport: Transport, config: ServiceConfig) => Observable<void>;
  startService: (transport: Transport, serviceName: string) => Observable<void>;
  stopService: (transport: Transport, serviceName: string) => Observable<void>;
  restartService: (transport: Transport, serviceName: string) => Observable<void>;
  enableService: (transport: Transport, serviceName: string) => Observable<void>;
  isActive: (transport: Transport, serviceName: string) => Observable<boolean>;
  getLogs: (transport: Transport, serviceName: string, lines?: number) => Observable<string>;
}
