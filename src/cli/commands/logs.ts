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
  return async (
    appName: string,
    options: { config?: string; lines?: string; follow?: boolean },
  ): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';
    const lineCount = parseInt(options.lines ?? '50', 10) || 50;
    const follow = !!options.follow;

    const configFile = await firstValueFrom(loadConfig(configDir));
    const apps = await firstValueFrom(scanApps(process.cwd(), { appName }));
    if (apps.length === 0) {
      console.log(`App '${appName}' not found.`);
      return;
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

      console.log(
        `\n  Showing logs for ${resolvedConfig.serviceName} (${resolvedConfig.serviceManager})${follow ? ' (streaming)' : ''}:\n`,
      );

      if (follow) {
        return new Promise((resolve) => {
          const subscription = manager.streamLogs(transport, resolvedConfig.serviceName, lineCount).subscribe({
            next: (chunk) => {
              process.stdout.write(chunk);
            },
            error: (error) => {
              console.error(`\nStream error: ${error.message}`);
              resolve();
            },
            complete: () => {
              console.log('\nStream closed.');
              resolve();
            },
          });

          // Handle Ctrl+C
          const sigintHandler = async () => {
            subscription.unsubscribe();
            await firstValueFrom(transport.disconnect());
            process.removeListener('SIGINT', sigintHandler);
            console.log('\n  Log stream stopped.');
            resolve();
          };

          process.on('SIGINT', sigintHandler);
        });
      } else {
        const logs = await firstValueFrom(
          manager.getLogs(transport, resolvedConfig.serviceName, lineCount),
        );
        logs.split('\n').forEach((line: string) => {
          if (line.trim()) console.log(`  ${line}`);
        });
        console.log();
        await firstValueFrom(transport.disconnect());
      }
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
};
