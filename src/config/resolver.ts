import type { DeployConfigFile, DeployConfig, ResolvedAppConfig, ScannedApp } from '@/core/types';
import { isPlainObject } from '@/utils/helpers';

const DEFAULTS: Partial<DeployConfig> = {
  transport: {
    type: 'ssh',
    host: 'localhost',
    port: 22,
    username: 'root',
  } as never,
  installPath: '/opt/services/{appName}',
  serviceName: '{appName}',
  nodeVersion: '20',
  env: {},
  build: {
    enabled: true,
    target: 'build',
    configuration: 'production',
    extraArgs: [],
  },
  packageJsonSource: 'root',
  npmInstallArgs: ['--omit=dev'],
  restartIfRunning: true,
  user: 'ubuntu',
  group: 'ubuntu',
  outDir: 'dist',
  serviceManager: 'systemd',
  versioning: {
    enabled: false,
    keepReleases: 5,
  },
  extraFiles: [],
  preDeploy: [],
  postDeploy: [],
  systemDependencies: undefined,
};

const deepMergeInner = (
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> => {
  const result = { ...target };

  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === null) continue;
    if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMergeInner(
        result[key] as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else {
      result[key] = value;
    }
  }

  return result;
};

export const deepMerge = <T extends Record<string, unknown>>(
  ...objects: Array<Partial<T> | undefined>
): T => {
  const filtered = objects.filter(Boolean) as Array<Record<string, unknown>>;
  if (filtered.length === 0) return {} as T;
  if (filtered.length === 1) return filtered[0] as T;

  const [first, ...rest] = filtered;
  return rest.reduce(
    (acc, obj) => deepMergeInner(acc, obj),
    { ...first },
  ) as T;
};

export const resolveAppConfig = (
  appName: string,
  config: DeployConfigFile,
  scannedApp: ScannedApp,
): ResolvedAppConfig => {
  const globalConfig = config.global ?? {};
  const appConfig = config.apps?.[appName] ?? {};
  const defaults = DEFAULTS as unknown as Record<string, unknown>;
  const global = globalConfig as unknown as Record<string, unknown>;
  const app = appConfig as unknown as Record<string, unknown>;

  const merged = deepMerge(defaults, global, app);

  const servicePrefix = globalConfig.servicePrefix ?? '';
  const installPath = String(merged.installPath ?? DEFAULTS.installPath).replace(
    '{appName}',
    appName,
  );
  const serviceName = servicePrefix
    ? `${servicePrefix}-${appName}`
    : String(merged.serviceName ?? appName).replace('{appName}', appName);

  return {
    ...merged,
    appName,
    installPath,
    serviceName,
    outDir: scannedApp.outDir || merged.outDir as string,
    plugins: globalConfig.plugins ?? [],
  } as ResolvedAppConfig;
};

export const resolveEnvVars = (): Record<string, string> => {
  const env: Record<string, string> = {};
  const prefix = 'REMOTLY_';
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith(prefix) && value) {
      const configKey = key.slice(prefix.length).toLowerCase();
      env[configKey] = value;
    }
  }
  return env;
};
