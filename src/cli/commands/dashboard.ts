import { firstValueFrom } from 'rxjs';
import type { PluginRegistry } from '@/core/types';
import { scanApps } from '@/scanner';
import { loadConfig } from '@/config';
import { deployCommand } from './deploy';
import { statusCommand } from './status';
import { logsCommand } from './logs';
import { rollbackCommand } from './rollback';
import { versionsCommand } from './versions';
import { initCommand } from './init';

export const dashboardCommand = (registry: PluginRegistry) => {
  return async (options: { config?: string }): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';
    const inquirer = (await import('inquirer')).default;

    const clear = () => console.clear();
    const wait = () => new Promise((resolve) => setTimeout(resolve, 1000));
    const pressAnyKey = async () => {
      await inquirer.prompt([
        {
          type: 'input',
          name: 'key',
          message: 'Press Enter to continue...',
        },
      ]);
    };

    let exit = false;

    while (!exit) {
      clear();
      console.log('\n  ░▒▓█ REMOTLY — DASHBOARD █▓▒░\n');

      const { action } = await inquirer.prompt([
        {
          type: 'list',
          name: 'action',
          message: 'Main Menu:',
          choices: [
            { name: '🚀  Deploy Application(s)', value: 'deploy' },
            { name: '📊  Check Services Status', value: 'status' },
            { name: '📋  View Application Logs', value: 'logs' },
            { name: '⏪  Rollback to Previous Version', value: 'rollback' },
            { name: '🔢  List Deployment Versions', value: 'versions' },
            { name: '⚙️   Initialize / Setup Config', value: 'init' },
            new inquirer.Separator(),
            { name: '❌  Exit', value: 'exit' },
          ],
        },
      ]);

      if (action === 'exit') {
        exit = true;
        continue;
      }

      try {
        switch (action) {
          case 'deploy': {
            await deployCommand(registry)({ config: configDir });
            await pressAnyKey();
            break;
          }
          case 'status': {
            await statusCommand()({ config: configDir });
            await pressAnyKey();
            break;
          }
          case 'logs': {
            const apps = await firstValueFrom(scanApps(process.cwd()));
            if (apps.length === 0) {
              console.log('No apps found.');
              await pressAnyKey();
              break;
            }

            const { appName } = await inquirer.prompt([
              {
                type: 'list',
                name: 'appName',
                message: 'Select app to view logs:',
                choices: apps.map((a) => a.name),
              },
            ]);

            const { follow } = await inquirer.prompt([
              {
                type: 'confirm',
                name: 'follow',
                message: 'Follow logs (streaming)?',
                default: false,
              },
            ]);

            const { lines } = await inquirer.prompt([
              {
                type: 'input',
                name: 'lines',
                message: 'Number of lines:',
                default: '50',
              },
            ]);

            await logsCommand()(appName, { config: configDir, lines, follow });
            if (!follow) await pressAnyKey();
            break;
          }
          case 'rollback': {
            const apps = await firstValueFrom(scanApps(process.cwd()));
            if (apps.length === 0) {
              console.log('No apps found.');
              await pressAnyKey();
              break;
            }

            const { appName } = await inquirer.prompt([
              {
                type: 'list',
                name: 'appName',
                message: 'Select app to rollback:',
                choices: apps.map((a) => a.name),
              },
            ]);

            await rollbackCommand()(appName, { config: configDir });
            await pressAnyKey();
            break;
          }
          case 'versions': {
            const apps = await firstValueFrom(scanApps(process.cwd()));
            if (apps.length === 0) {
              console.log('No apps found.');
              await pressAnyKey();
              break;
            }

            const { appName } = await inquirer.prompt([
              {
                type: 'list',
                name: 'appName',
                message: 'Select app to list versions:',
                choices: apps.map((a) => a.name),
              },
            ]);

            await versionsCommand()(appName, { config: configDir });
            await pressAnyKey();
            break;
          }
          case 'init': {
            await initCommand()({ config: configDir });
            await pressAnyKey();
            break;
          }
        }
      } catch (err) {
        console.error(`\nError: ${err instanceof Error ? err.message : String(err)}`);
        await pressAnyKey();
      }
    }

    console.log('\n  Goodbye! 👋\n');
  };
};
