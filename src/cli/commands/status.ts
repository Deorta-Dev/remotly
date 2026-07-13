import { firstValueFrom } from 'rxjs';

import { scanApps } from '@/scanner';
import { loadConfig, resolveAppConfig } from '@/config';
import { createPluginRegistry } from '@/core/plugin-registry';
import { registerTransportToRegistry } from '@/core/plugin-registry';
import { registerServiceManagerToRegistry } from '@/core/plugin-registry';
import { systemdManager } from '@/service-manager';
import { pm2Manager } from '@/service-manager';
import { sshTransport } from '@/transport';
import { ConfigError } from '@/core/errors';

export const statusCommand = () => {
  return async (options: { config?: string; app?: string }): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';

    let configFile;
    try {
      configFile = await firstValueFrom(loadConfig(configDir));
    } catch {
      console.log('No configuration found. Run "remotly init" first.');
      process.exit(0);
      return;
    }

    const apps = await firstValueFrom(scanApps(process.cwd(), { appName: options.app }));
    if (apps.length === 0) {
      console.log('No applications found.');
      process.exit(0);
      return;
    }

    const transport = sshTransport();
    const systemd = systemdManager();
    const pm2 = pm2Manager();

    for (const app of apps) {
      try {
        const resolvedConfig = resolveAppConfig(app.name, configFile, app);
        const manager = resolvedConfig.serviceManager === 'pm2' ? pm2 : systemd;
        console.log(`\n  ${app.name}:`);

        await firstValueFrom(transport.connect(resolvedConfig.transport));

        const active = await firstValueFrom(
          manager.isActive(transport, resolvedConfig.serviceName),
        );
        const status = active ? '\x1b[32m● active\x1b[0m' : '\x1b[31m● inactive\x1b[0m';
        const managerLabel = resolvedConfig.serviceManager ?? 'systemd';
        console.log(`    Service: ${resolvedConfig.serviceName} (${managerLabel}) ${status}`);

        if (active) {
          const logs = await firstValueFrom(manager.getLogs(transport, resolvedConfig.serviceName, 5));
          if (logs.trim()) {
            console.log(`    Recent logs:\n${logs.split('\n').slice(0, 3).map((l: string) => `      ${l}`).join('\n')}`);
          }
        }

        const versioning = resolvedConfig.versioning?.enabled;
        if (versioning) {
          const releasesPath = `${resolvedConfig.installPath}/releases`;
          const listResult = await firstValueFrom(
            transport.execSafe(`ls -1 "${releasesPath}" 2>/dev/null | wc -l || echo 0`),
          );
          const count = parseInt(listResult.stdout.trim(), 10) || 0;
          if (count > 0) {
            const currentResult = await firstValueFrom(
              transport.execSafe(`readlink "${resolvedConfig.installPath}/current" 2>/dev/null || echo "none"`),
            );
            const current = currentResult.stdout.trim().split('/').pop() || 'unknown';
            console.log(`    Versions: ${count} total (current: ${current})`);
          }
        }

        await firstValueFrom(transport.disconnect());
      } catch (error) {
        console.log(`    ${app.name}: \x1b[31merror\x1b[0m - ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    console.log();
  };
};
