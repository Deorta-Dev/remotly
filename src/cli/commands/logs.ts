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

export const logsCommand = () => {
  return async (appName: string, options: { config?: string; lines?: string }): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';
    const lineCount = parseInt(options.lines ?? '50', 10) || 50;

    const configFile = await firstValueFrom(loadConfig(configDir));
    const apps = await firstValueFrom(scanApps(process.cwd(), { appName }));
    if (apps.length === 0) {
      console.log(`App '${appName}' not found.`);
      process.exit(1);
    }

    const app = apps[0]!;
    const resolvedConfig = resolveAppConfig(appName, configFile, app);

    const registry = createPluginRegistry();
    const systemd = systemdManager();
    const pm2 = pm2Manager();
    registerTransportToRegistry(registry, 'ssh', sshTransport());
    registerServiceManagerToRegistry(registry, 'systemd', systemd);
    registerServiceManagerToRegistry(registry, 'pm2', pm2);

    const transport = sshTransport();
    try {
      await firstValueFrom(transport.connect(resolvedConfig.transport));
      const manager = resolvedConfig.serviceManager === 'pm2' ? pm2 : systemd;
      const logs = await firstValueFrom(manager.getLogs(transport, resolvedConfig.serviceName, lineCount));
      console.log(`\n  ${resolvedConfig.serviceName} (${resolvedConfig.serviceManager}):\n`);
      logs.split('\n').forEach((line: string) => {
        if (line.trim()) console.log(`  ${line}`);
      });
      console.log();
      await firstValueFrom(transport.disconnect());
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    }
  };
};
