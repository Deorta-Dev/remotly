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

export const rollbackCommand = () => {
  return async (appName: string, options: { version?: string; config?: string }): Promise<void> => {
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
    const result = await firstValueFrom(deployer.rollback(appName, options.version, configDir));

    if (result.success) {
      console.log(`\n  ✓ Rollback successful (${result.duration}ms)\n`);
    } else {
      console.error(`\n  ✗ Rollback failed: ${result.error}\n`);
      process.exit(1);
    }
  };
};
