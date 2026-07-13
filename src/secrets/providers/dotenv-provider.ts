import * as fs from 'node:fs';
import * as path from 'node:path';

import { of } from 'rxjs';

import { fileExists, readFile } from '@/utils/file';
import type { SecretsProvider } from '@/secrets/types';

const parseDotenv = (content: string): Record<string, string> => {
  const result: Record<string, string> = {};

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    result[key] = value;
  }

  return result;
};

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
