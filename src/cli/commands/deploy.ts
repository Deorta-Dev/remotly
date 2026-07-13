import { firstValueFrom } from 'rxjs';

import { createDeployer } from '@/core/deployer';
import type { PluginRegistry, DeployResult } from '@/core/types';
import { printSummary } from '@/cli/ui/table';
import { selectApps, confirmDeploy, selectParallel } from '@/cli/ui/prompts';
import { scanApps } from '@/scanner';

export const deployCommand = (registry: PluginRegistry) => {
  return async (options: {
    app?: string;
    config?: string;
    parallel?: boolean;
    noBuild?: boolean;
    dryRun?: boolean;
    envFile?: string;
  }): Promise<void> => {
    const deployer = createDeployer(registry);

    if (options.dryRun) {
      const apps = options.app ? [options.app] : [];

      for (const appName of apps) {
        const plan = await firstValueFrom(
          deployer.dryRun({
            appName,
            configDir: options.config,
            noBuild: options.noBuild,
            envFile: options.envFile,
          }),
        );
        console.log(`\nDry run for ${appName}:`);
        console.log(`  Install path: ${plan.config.installPath}`);
        console.log(`  Service name: ${plan.config.serviceName}`);
        console.log('  Steps:');
        plan.steps.forEach((step) => console.log(`    - [${step.phase}] ${step.name}`));
      }
      return;
    }

    const appsToDeploy: string[] = [];

    if (options.app) {
      appsToDeploy.push(options.app);
    } else {
      const scanned = await firstValueFrom(scanApps(process.cwd()));
      if (scanned.length === 0) {
        console.log('No applications found. Run "remotly init" first.');
        process.exit(0);
      }
      const selected = await selectApps(scanned);
      appsToDeploy.push(...selected);
    }

    if (appsToDeploy.length === 0) {
      console.log('No applications selected.');
      process.exit(0);
    }

    const confirmed = await confirmDeploy(appsToDeploy);
    if (!confirmed) {
      console.log('Deploy cancelled.');
      process.exit(0);
    }

    const parallel = options.parallel ?? (appsToDeploy.length > 1 ? await selectParallel() : false);

    const requests = appsToDeploy.map((appName) => ({
      appName,
      options: {
        appName,
        configDir: options.config,
        noBuild: options.noBuild,
        envFile: options.envFile,
      },
    }));

    const results = await firstValueFrom(
      deployer.deployMultiple(requests, parallel),
    );

    printSummary(results);

    const hasFailures = results.some((r: DeployResult) => !r.success);
    if (hasFailures) {
      process.exit(1);
    }
  };
};
