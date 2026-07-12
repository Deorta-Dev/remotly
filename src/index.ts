import { createPluginRegistry, registerPlugin } from './core/plugin-registry';

// ===== High-level API =====
export { createDeployer, createPipelineRunner, DEFAULT_STEPS } from './core/deployer';
export type { Deployer } from './core/deployer';
export { createPluginRegistry, registerPlugin, getPlugin, getPlugins } from './core/plugin-registry';

// ===== Config =====
export {
  loadConfig,
  resolveAppConfig,
  deepMerge,
  resolveEnvVars,
  initGlobalConfig,
  initAppConfig,
  ensureGitignore,
  setConfigProvider,
  getConfigProvider,
  yamlConfigProvider,
  jsonConfigProvider,
} from './config';

// ===== Scanner =====
export { scanApps, registerScanner, getScanners, resetScanners } from './scanner';
export { nxScanner } from './scanner/scanners/nx-scanner';
export { singleAppScanner } from './scanner/scanners/single-app-scanner';

// ===== Builder =====
export { registerBuilder, getBuilders, resetBuilders, nxBuilder, scriptBuilder } from './builder';

// ===== Transport =====
export {
  registerTransport,
  getTransports,
  resetTransports,
  sshTransport,
  localTransport,
} from './transport';

// ===== Service Manager =====
export {
  registerServiceManager,
  getServiceManagers,
  resetServiceManagers,
  systemdManager,
  pm2Manager,
} from './service-manager';

// ===== Secrets =====
export {
  registerSecretsProvider,
  getSecretsProviders,
  resetSecretsProviders,
  resolveSecretsInObject,
  hasPlaceholders,
  envProvider,
  dotenvProvider,
  clearDotenvCache,
  placeholderProvider,
  resolvePlaceholders,
} from './secrets';

// ===== Types =====
export type {
  AppKind,
  ScannedApp,
  BuildOptions,
  BuildResult,
  Scanner,
  BuildProvider,
  TransportConfig,
  SshTransportConfig,
  LocalTransportConfig,
  ExecOptions,
  ExecResult,
  Transport,
  ServiceConfig,
  ServiceManager,
  SecretsProvider,
  DeployConfig,
  DeployConfigFile,
  ResolvedAppConfig,
  DeployContext,
  DeployResult,
  DeployPlan,
  PipelinePhase,
  PipelineStep,
  DeployHooks,
  RemotlyPlugin,
  PluginRegistry,
  DeployOptions,
  MultiDeployOptions,
  DeployRequest,
  LoadConfigOptions,
  ScannerOptions,
  PreDeployCommand,
  PostDeployCommand,
  SystemDependencyConfig,
  PackageManagerType,
  RemoteOsFamily,
  RemoteOsInfo,
  RunOnTarget,
  ServiceManagerType,
  ExtraFileConfig,
  VersioningConfig,
  VersionInfo,
} from './core/types';

// ===== Errors =====
export {
  RemotlyError,
  ConfigError,
  ConnectionError,
  BuildError,
  TransportError,
  ServiceError,
  ScannerError,
  SecretsError,
  isRemotlyError,
  toError,
} from './core/errors';

// ===== Plugin API Convenience =====
const _defaultRegistry = createPluginRegistry();

export const use = (plugin: Parameters<typeof registerPlugin>[1]): void => {
  registerPlugin(_defaultRegistry, plugin);
};

export { _defaultRegistry as defaultRegistry };
