import * as path from 'node:path';

import { of } from 'rxjs';

import { fileExists, readFile } from '@/utils/file';
import { parseDotenv } from '@/utils/env-loader';
import type { SecretsProvider } from '@/secrets/types';

let envCache: Record<string, string> | null = null;

const loadEnvFile = (envPath?: string): Record<string, string> => {
  if (envCache) return envCache;

  const paths = envPath
    ? [envPath]
    : ['.env', '.env.local', '.env.production'];

  const env: Record<string, string> = {};

  for (const p of paths) {
    const resolved = path.resolve(p);
    if (fileExists(resolved)) {
      const content = readFile(resolved);
      Object.assign(env, parseDotenv(content));
    }
  }

  envCache = env;
  return env;
};

export const clearDotenvCache = (): void => {
  envCache = null;
};

export const dotenvProvider = (envPath?: string): SecretsProvider => {
  const env = loadEnvFile(envPath);

  return {
    name: 'dotenv',
    resolve: (template: string) => {
      const varName = template.replace(/^\${(.+)}$/, '$1');
      if (varName === template) return of(null);

      const value = env[varName];
      if (value !== undefined) {
        return of(value);
      }

      return of(null);
    },
  };
};
