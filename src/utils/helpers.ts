import * as os from 'node:os';
import * as path from 'node:path';

export const resolveTilde = (filePath: string): string => {
  if (filePath.startsWith('~/') || filePath === '~') {
    const home = os.homedir();
    return filePath === '~' ? home : path.join(home, filePath.slice(2));
  }
  return filePath;
};

export const sleep = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

export const isString = (value: unknown): value is string => {
  return typeof value === 'string';
};

export const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return isPlainObject(value);
};

export const noop = (): void => {
  /* no operation */
};

export const identity = <T>(value: T): T => value;
