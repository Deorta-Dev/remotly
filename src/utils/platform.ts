import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileExists } from './file';

export type PackageManager = 'npm' | 'yarn' | 'pnpm' | 'bun';

export type PlatformOS = 'linux' | 'darwin' | 'win32';

export const detectPackageManager = (rootDir: string): PackageManager => {
  if (fileExists(path.join(rootDir, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fileExists(path.join(rootDir, 'yarn.lock'))) return 'yarn';
  if (fileExists(path.join(rootDir, 'bun.lockb'))) return 'bun';
  if (fileExists(path.join(rootDir, 'package-lock.json'))) return 'npm';
  return 'npm';
};

export const detectOS = (): PlatformOS => {
  return process.platform as PlatformOS;
};

export const isWindows = (): boolean => {
  return process.platform === 'win32';
};

export const getNpmBinPath = (rootDir: string): string => {
  return path.join(rootDir, 'node_modules', '.bin');
};

export const resolvePm = (rootDir: string): string => {
  const pm = detectPackageManager(rootDir);
  return pm === 'npm' ? 'npx' : pm;
};
