import { of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import type { DeployConfigFile, LoadConfigOptions } from '@/core/types';
import { ConfigError } from '@/core/errors';
import { yamlConfigProvider } from './providers/yaml-provider';
import type { ConfigProvider } from './types';

let configProvider: ConfigProvider = yamlConfigProvider();

export const setConfigProvider = (provider: ConfigProvider): void => {
  configProvider = provider;
};

export const getConfigProvider = (): ConfigProvider => configProvider;

export const loadConfig = (
  configDir: string = './.remotly-config',
  _options?: LoadConfigOptions,
) => {
  return configProvider.load(configDir).pipe(
    map((config) => {
      if (!config.global && !config.apps) {
        throw new ConfigError(
          `No valid configuration found in ${configDir}. Run 'remotly init' to create one.`,
        );
      }
      return config;
    }),
    catchError((error) => {
      if (error instanceof ConfigError) throw error;
      throw new ConfigError(`Failed to load config: ${String(error)}`);
    }),
  );
};
