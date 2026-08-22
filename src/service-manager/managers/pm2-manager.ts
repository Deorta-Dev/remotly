import { Observable, of } from 'rxjs';
import { map, mergeMap, catchError, reduce } from 'rxjs/operators';

import type { ServiceConfig, Transport } from '@/core/types';
import { ServiceError } from '@/core/errors';
import type { ServiceManager } from '@/service-manager/types';

const ensurePm2Installed = (transport: Transport): Observable<void> => {
  return transport.execSafe('which pm2 || command -v pm2').pipe(
    mergeMap((result) => {
      if (result.code === 0 && result.stdout.trim()) {
        return of(void 0);
      }
      return transport.exec('sudo npm install -g pm2').pipe(
        catchError((err) => {
          throw new ServiceError(`Failed to install PM2: ${String(err)}`);
        }),
        map(() => undefined),
      );
    }),
  );
};

const buildEcosystemFile = (config: ServiceConfig): string => {
  const envVars = Object.entries(config.env)
    .map(([key, value]) => `      ${key}: "${value}"`)
    .join(',\n');

  const script = config.execStart ?? 'dist/main.js';

  return `module.exports = {
  apps: [{
    name: "${config.serviceName}",
    cwd: "${config.installPath}/current",
    script: "${script}",
    node_args: "${config.nodeVersion ? `--node-version=${config.nodeVersion}` : ''}",
    env: {
${envVars}
    },
    max_memory_restart: "1G",
    error_file: "${config.installPath}/current/logs/err.log",
    out_file: "${config.installPath}/current/logs/out.log",
    merge_logs: true,
    log_date_format: "YYYY-MM-DD HH:mm:ss",
    watch: false,
    autorestart: true,
    restart_delay: 10000,
  }]
};
`;
};

export const pm2Manager = (): ServiceManager => ({
  name: 'pm2',
  getType: () => 'pm2' as const,

  generateServiceFile: (config: ServiceConfig) => buildEcosystemFile(config),

  installService: (transport: Transport, config: ServiceConfig) => {
    const ecosystemContent = buildEcosystemFile(config);
    const ecosystemPath = `${config.installPath}/current/ecosystem.config.js`;

    return ensurePm2Installed(transport).pipe(
      mergeMap(() =>
        transport.exec(`mkdir -p "${config.installPath}/current/logs"`),
      ),
      mergeMap(() =>
        transport.exec(
          `cat > ${ecosystemPath} << 'ECOSYSTEMEOF'\n${ecosystemContent}\nECOSYSTEMEOF`,
        ),
      ),
      map(() => undefined),
    );
  },

  startService: (transport: Transport, serviceName: string) => {
    return transport.execSafe(`pm2 list`).pipe(
      mergeMap((listResult) => {
        const running = listResult.stdout.includes(serviceName);
        if (running) {
          return transport.exec(`pm2 restart ${serviceName}`).pipe(map(() => undefined));
        }
        return transport.exec(`pm2 start ${serviceName}`).pipe(
          catchError(() =>
            transport.exec(`pm2 start ecosystem.config.js --only ${serviceName}`),
          ),
          map(() => undefined),
        );
      }),
    );
  },

  stopService: (transport: Transport, serviceName: string) => {
    return transport.execSafe(`pm2 delete ${serviceName}`).pipe(
      catchError(() => transport.exec(`pm2 stop ${serviceName}`)),
      map(() => undefined),
    );
  },

  restartService: (transport: Transport, serviceName: string) => {
    return transport.execSafe(`pm2 restart ${serviceName}`).pipe(
      catchError(() => transport.exec(`pm2 start ${serviceName}`)),
      map(() => undefined),
    );
  },

  enableService: (transport: Transport, serviceName: string) => {
    return transport.exec(`pm2 startup`).pipe(
      mergeMap(() => transport.exec(`pm2 save`)),
      map(() => undefined),
    );
  },

  isActive: (transport: Transport, serviceName: string) => {
    return transport.execSafe(`pm2 list`).pipe(
      map((result) => {
        const lines = result.stdout.split('\n');
        return lines.some(
          (line) =>
            line.includes(serviceName) &&
            (line.includes('online') || line.includes('running')),
        );
      }),
    );
  },

  getLogs: (transport: Transport, serviceName: string, lines: number = 50) => {
    return transport
      .exec(`pm2 logs ${serviceName} --lines ${lines} --nostream`)
      .pipe(
        reduce((acc, chunk) => acc + chunk, ''),
        catchError(() =>
          transport
            .exec(`cat "${serviceName}-out.log" 2>/dev/null || echo "No logs available"`)
            .pipe(
              reduce((acc, chunk) => acc + chunk, ''),
              catchError(() => of('No logs available')),
            ),
        ),
      );
  },

  streamLogs: (transport: Transport, serviceName: string, lines: number = 50) => {
    return transport.exec(`pm2 logs ${serviceName} --lines ${lines}`);
  },
});
