#!/usr/bin/env node

import { Command } from 'commander';

import { createPluginRegistry } from '@/core/plugin-registry';
import { registerScannerToRegistry } from '@/core/plugin-registry';
import { registerBuilderToRegistry } from '@/core/plugin-registry';
import { registerTransportToRegistry } from '@/core/plugin-registry';
import { registerServiceManagerToRegistry } from '@/core/plugin-registry';
import { registerSecretsProviderToRegistry } from '@/core/plugin-registry';
import { nxScanner } from '@/scanner/scanners/nx-scanner';
import { singleAppScanner } from '@/scanner/scanners/single-app-scanner';
import { nxBuilder } from '@/builder/providers/nx-builder';
import { scriptBuilder } from '@/builder/providers/script-builder';
import { sshTransport } from '@/transport/transports/ssh-transport';
import { localTransport } from '@/transport/transports/local-transport';
import { systemdManager } from '@/service-manager/managers/systemd-manager';
import { pm2Manager } from '@/service-manager/managers/pm2-manager';
import { envProvider } from '@/secrets/providers/env-provider';
import { dotenvProvider } from '@/secrets/providers/dotenv-provider';
import { deployCommand } from './commands/deploy';
import { listCommand } from './commands/list';
import { initCommand, initAppCommand } from './commands/init';
import { statusCommand } from './commands/status';
import { logsCommand } from './commands/logs';
import { rollbackCommand } from './commands/rollback';
import { versionsCommand } from './commands/versions';
import { dashboardCommand } from './commands/dashboard';

const WELCOME_BANNER = `
  ╔══════════════════════════════════════════════════════════╗
  ║            @deorta-dev/remotly v2.1.0                   ║
  ║           Remote Deploy Toolkit — Deploy Node apps      ║
  ║                  via SSH with ease                       ║
  ╚══════════════════════════════════════════════════════════╝

  📖  README (EN):  https://github.com/deorta-dev/remotly#readme
  📖  README (ES):  https://github.com/deorta-dev/remotly/blob/main/README.es.md
  📚  Config Docs:  https://github.com/deorta-dev/remotly/blob/main/CONFIG_SCHEMA.md

  🚀  Quick start:
       $ remotly init              # create config
       $ remotly deploy --app api  # deploy an app
       $ remotly --help             # full usage

`;

const GUIDE_TEXT = `
  ░▒▓█ REMOTLY — Remote Deploy Toolkit █▓▒░

  Deploy your Node.js / NestJS apps to any server via SSH.

  COMMANDS:
    deploy       Deploy applications to remote servers
    list         List available applications
    init         Create global configuration
    init-app     Create configuration for a specific app
    status       Check status of deployed services
    logs         Fetch logs from a deployed service
    rollback     Rollback to a previous deployment version
    versions     List available deployment versions

  QUICK START:
    1. remotly init              → creates .remotly-config/global.yml
    2. edit .remotly-config/global.yml  → set your server details
    3. remotly list              → see available apps
    4. remotly deploy --app <name>    → deploy!

  DOCS:
    📖  English:  https://github.com/deorta-dev/remotly#readme
    📖  Español:  https://github.com/deorta-dev/remotly/blob/main/README.es.md
    📚  Config:   https://github.com/deorta-dev/remotly/blob/main/CONFIG_SCHEMA.md

  EXAMPLES:
    remotly deploy                    # interactive mode
    remotly deploy --app api          # headless
    remotly deploy --app api --app worker --parallel
    remotly deploy --app api --dry-run
    remotly status                    # check running services
`;

const setupBuiltinPlugins = () => {
  const registry = createPluginRegistry();

  registerScannerToRegistry(registry, 'nx', nxScanner());
  registerScannerToRegistry(registry, 'single-app', singleAppScanner());
  registerBuilderToRegistry(registry, 'nx', nxBuilder());
  registerBuilderToRegistry(registry, 'script', scriptBuilder());
  registerTransportToRegistry(registry, 'ssh', sshTransport());
  registerTransportToRegistry(registry, 'local', localTransport());
  registerServiceManagerToRegistry(registry, 'systemd', systemdManager());
  registerServiceManagerToRegistry(registry, 'pm2', pm2Manager());
  registerSecretsProviderToRegistry(registry, 'env', envProvider());
  registerSecretsProviderToRegistry(registry, 'dotenv', dotenvProvider());

  return registry;
};

const main = (): void => {
  const registry = setupBuiltinPlugins();

  const program = new Command();

  program
    .name('remotly')
    .description('Remote Deploy Toolkit — deploy Node apps via SSH')
    .version('2.1.0')
    .addHelpText('beforeAll', WELCOME_BANNER)
    .addHelpText('afterAll', `
  📖  Documentation:
       English: https://github.com/deorta-dev/remotly#readme
       Español: https://github.com/deorta-dev/remotly/blob/main/README.es.md
       Config:  https://github.com/deorta-dev/remotly/blob/main/CONFIG_SCHEMA.md
`);

  program
    .command('deploy')
    .description('Deploy applications to remote servers')
    .option('-a, --app <name>', 'Application name to deploy (can be repeated)')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .option('-p, --parallel', 'Deploy multiple apps in parallel')
    .option('--no-build', 'Skip build step')
    .option('--dry-run', 'Preview deploy plan without executing')
    .option('--env-file <path>', 'Load additional .env file')
    .action(deployCommand(registry));

  program
    .command('list')
    .description('List available applications in the project')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .action(listCommand());

  program
    .command('init')
    .description('Create global deploy configuration (.remotly-config/global.yml)')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .action(initCommand());

  program
    .command('init-app')
    .description('Create configuration for a specific application')
    .argument('<appName>', 'Application name')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .action(initAppCommand());

  program
    .command('status')
    .description('Check status of deployed services on remote servers')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .option('-a, --app <name>', 'Application name')
    .action(statusCommand());

  program
    .command('logs')
    .description('Fetch logs from a deployed service')
    .argument('<appName>', 'Application name')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .option('-n, --lines <number>', 'Number of log lines', '50')
    .option('-f, --follow', 'Follow log output')
    .action(logsCommand());

  program
    .command('rollback')
    .description('Rollback to a previous version')
    .argument('<appName>', 'Application name')
    .option('-v, --version <version>', 'Specific version to rollback to (default: previous)')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .action(rollbackCommand());

  program
    .command('versions')
    .description('List available deployment versions')
    .argument('<appName>', 'Application name')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .action(versionsCommand());

  program
    .command('dashboard')
    .description('Open interactive dashboard')
    .option('-c, --config <dir>', 'Config directory', './.remotly-config')
    .action(dashboardCommand(registry));

  if (process.argv.length <= 2) {
    dashboardCommand(registry)({}).catch(() => {
      console.log(GUIDE_TEXT);
      process.exit(0);
    });
    return;
  }

  program.parse(process.argv);
};

main();
