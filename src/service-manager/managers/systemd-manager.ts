import { of } from 'rxjs';
import { map, mergeMap, reduce, catchError } from 'rxjs/operators';

import type { ServiceConfig, Transport } from '@/core/types';
import type { ServiceManager } from '@/service-manager/types';

const buildServiceFile = (config: ServiceConfig): string => {
  const envVars = Object.entries(config.env)
    .map(([key, value]) => `Environment=${key}=${value}`)
    .join('\n');

  const user = config.user ?? 'root';
  const group = config.group ?? user;

  return `[Unit]
Description=${config.serviceName}
After=network.target

[Service]
Type=simple
User=${user}
Group=${group}
WorkingDirectory=${config.installPath}/current
ExecStart=/usr/bin/node dist/main.js
Restart=always
RestartSec=10
${envVars}

[Install]
WantedBy=multi-user.target
`;
};

export const systemdManager = (): ServiceManager => ({
  name: 'systemd',
  getType: () => 'systemd' as const,

  generateServiceFile: (config: ServiceConfig) => buildServiceFile(config),

  installService: (transport: Transport, config: ServiceConfig) => {
    const serviceContent = buildServiceFile(config);
    const servicePath = `/etc/systemd/system/${config.serviceName}.service`;

    return transport
      .exec(
        `sudo tee ${servicePath} << 'SERVICEEOF'\n${serviceContent}\nSERVICEEOF`,
      )
      .pipe(
        mergeMap(() => transport.exec('sudo systemctl daemon-reload')),
        mergeMap(() => transport.exec(`sudo systemctl reset-failed ${config.serviceName}`).pipe(catchError(() => of('')))),
        map(() => undefined),
      );
  },

  startService: (transport: Transport, serviceName: string) => {
    return transport.exec(`sudo systemctl start ${serviceName}`).pipe(map(() => undefined));
  },

  stopService: (transport: Transport, serviceName: string) => {
    return transport.exec(`sudo systemctl stop ${serviceName}`).pipe(map(() => undefined));
  },

  restartService: (transport: Transport, serviceName: string) => {
    return transport.exec(`sudo systemctl restart ${serviceName}`).pipe(map(() => undefined));
  },

  enableService: (transport: Transport, serviceName: string) => {
    return transport.exec(`sudo systemctl enable ${serviceName}`).pipe(map(() => undefined));
  },

  isActive: (transport: Transport, serviceName: string) => {
    return transport
      .execSafe(`sudo systemctl is-active ${serviceName}`)
      .pipe(map((result) => result.stdout.trim() === 'active'));
  },

  getLogs: (transport: Transport, serviceName: string, lines: number = 50) => {
    return transport
      .exec(`sudo journalctl -u ${serviceName} -n ${lines} --no-pager`)
      .pipe(reduce((acc, chunk) => acc + chunk, ''));
  },

  streamLogs: (transport: Transport, serviceName: string, lines: number = 50) => {
    return transport.exec(`sudo journalctl -u ${serviceName} -n ${lines} -f`);
  },
});
