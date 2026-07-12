import { initGlobalConfig, initAppConfig } from '@/config';

export const initCommand = () => {
  return async (options: { config?: string }): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';
    initGlobalConfig(configDir);
    console.log(`\n  ✓ Global config created at ${configDir}/global.yml`);
    console.log('  ✓ .remotly-config/ added to .gitignore');
    console.log('  Edit this file with your server details.\n');
  };
};

export const initAppCommand = () => {
  return async (appName: string, options: { config?: string }): Promise<void> => {
    const configDir = options.config ?? './.remotly-config';
    initAppConfig(appName, configDir);
    console.log(`\n  ✓ Config created for '${appName}' at ${configDir}/${appName}.yml\n`);
  };
};
