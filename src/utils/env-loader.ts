import * as path from 'node:path';
import { fileExists, readFile } from './file';

const PLACEHOLDER_REGEX = /\$\{([^}]+)\}/g;

export const parseDotenv = (content: string): Record<string, string> => {
  const result: Record<string, string> = {};

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    result[key] = value;
  }

  return result;
};

let envCache: Record<string, string> | null = null;

export const loadEnv = (envPath?: string): Record<string, string> => {
  if (envCache) return envCache;

  const paths = envPath
    ? [envPath]
    : ['.env', '.env.local', '.env.production'];

  const env: Record<string, string> = { ...process.env } as Record<string, string>;

  for (const p of paths) {
    const resolved = path.resolve(process.cwd(), p);
    if (fileExists(resolved)) {
      const content = readFile(resolved);
      Object.assign(env, parseDotenv(content));
    }
  }

  envCache = env;
  return env;
};

export const interpolate = (content: string, env: Record<string, string>): string => {
  return content.replace(PLACEHOLDER_REGEX, (match, varName) => {
    return env[varName] !== undefined ? env[varName] : match;
  });
};
