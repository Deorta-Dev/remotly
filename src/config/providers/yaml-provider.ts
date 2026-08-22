import * as path from 'node:path';
import * as fs from 'node:fs';

import * as yaml from 'js-yaml';
import { of } from 'rxjs';

import type { DeployConfigFile } from '@/core/types';
import { ConfigError } from '@/core/errors';
import { fileExists, readFile } from '@/utils/file';
import { loadEnv, interpolate } from '@/utils/env-loader';
import type { ConfigProvider } from '@/config/types';

const loadYamlFile = (filePath: string): DeployConfigFile => {
  if (!fileExists(filePath)) {
    throw new ConfigError(`Config file not found: ${filePath}`);
  }
  const env = loadEnv();
  const content = readFile(filePath);
  const interpolated = interpolate(content, env);
  return yaml.load(interpolated) as DeployConfigFile;
};

const loadGlobalConfig = (configDir: string): DeployConfigFile => {
  const globalPath = path.join(configDir, 'global.yml');
  const altPath = path.join(configDir, 'global.yaml');

  if (fileExists(globalPath)) {
    return loadYamlFile(globalPath);
  }
  if (fileExists(altPath)) {
    return loadYamlFile(altPath);
  }
  return {};
};

const loadAppConfigs = (
  configDir: string,
): Record<string, Partial<DeployConfigFile['global']>> => {
  const appConfigs: Record<string, Partial<DeployConfigFile['global']>> = {};
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(configDir, { withFileTypes: true });
  } catch {
    return appConfigs;
  }

  for (const entry of entries) {
    if (entry.isFile() && (entry.name.endsWith('.yml') || entry.name.endsWith('.yaml'))) {
      if (entry.name === 'global.yml' || entry.name === 'global.yaml') continue;
      const appName = entry.name.replace(/\.ya?ml$/, '');
      const filePath = path.join(configDir, entry.name);
      const config = loadYamlFile(filePath);
      appConfigs[appName] = config.global ?? {};
    }
  }

  return appConfigs;
};

export const yamlConfigProvider = (): ConfigProvider => ({
  name: 'yaml',
  load: (configDir: string) => {
    const global = loadGlobalConfig(configDir);
    const appOverrides = loadAppConfigs(configDir);

    const appsFromGlobal: Record<string, any> = global.apps ?? {};
    const merged: DeployConfigFile = {
      global: global.global ?? {},
      apps: { ...appsFromGlobal, ...appOverrides },
    };

    return of(merged);
  },
});
