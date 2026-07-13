import { firstValueFrom } from 'rxjs';

import { createPluginRegistry } from '@/core/plugin-registry';
import { registerTransportToRegistry } from '@/core/plugin-registry';
import { registerServiceManagerToRegistry } from '@/core/plugin-registry';
import { registerBuilderToRegistry } from '@/core/plugin-registry';
import { registerScannerToRegistry } from '@/core/plugin-registry';
import { registerSecretsProviderToRegistry } from '@/core/plugin-registry';
import { createDeployer } from '@/core/deployer';
import { systemdManager } from '@/service-manager';
import { pm2Manager } from '@/service-manager';
import { sshTransport } from '@/transport';
import { nxScanner } from '@/scanner/scanners/nx-scanner';
import { singleAppScanner } from '@/scanner/scanners/single-app-scanner';
import { nxBuilder } from '@/builder/providers/nx-builder';
import { scriptBuilder } from '@/builder/providers/script-builder';
import { envProvider } from '@/secrets/providers/env-provider';
import { dotenvProvider } from '@/secrets/providers/dotenv-provider';

export const versionsCommand = () => {
  return async (appName: string, options: { config?: string }): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';

    const registry = createPluginRegistry();
    registerScannerToRegistry(registry, 'nx', nxScanner());
    registerScannerToRegistry(registry, 'single-app', singleAppScanner());
    registerBuilderToRegistry(registry, 'nx', nxBuilder());
    registerBuilderToRegistry(registry, 'script', scriptBuilder());
    registerTransportToRegistry(registry, 'ssh', sshTransport());
    registerServiceManagerToRegistry(registry, 'systemd', systemdManager());
    registerServiceManagerToRegistry(registry, 'pm2', pm2Manager());
    registerSecretsProviderToRegistry(registry, 'env', envProvider());
    registerSecretsProviderToRegistry(registry, 'dotenv', dotenvProvider());

    const deployer = createDeployer(registry);
    const versions = await firstValueFrom(deployer.listVersions(appName, configDir));

    if (versions.length === 0) {
      console.log(`\n  No deployments found for '${appName}'.\n`);
      return;
    }

    console.log(`\n  Deployments for ${appName}:\n`);
    const header = `  ${'Version'.padEnd(18)} ${'Date'.padEnd(22)} ${'Current'}`;
    console.log(`  ${header}`);
    console.log(`  ${'─'.repeat(header.length)}`);
    for (const v of versions) {
      const marker = v.isCurrent ? '← current' : '';
      console.log(
        `  ${v.version.padEnd(18)} ${v.date.padEnd(22)} ${marker ? '\x1b[32m' + marker + '\x1b[0m' : ''}`,
      );
    }
    console.log();
  };
};
