import type { Observable } from 'rxjs';

export type AppKind = 'nestjs' | 'node' | 'angular' | 'react' | 'next' | 'unknown';

export interface ScannedApp {
  name: string;
  root: string;
  outDir: string;
  kind: AppKind;
  metadata?: Record<string, unknown>;
}

export interface BuildOptions {
  target?: string;
  configuration?: string;
  extraArgs?: string[];
  cwd: string;
}

export interface BuildResult {
  success: boolean;
  error?: string;
  duration?: number;
}

export interface Scanner {
  readonly name: string;
  scan: (rootDir: string) => Observable<ScannedApp[]>;
}

export interface BuildProvider {
  readonly name: string;
  build: (appName: string, options: BuildOptions) => Observable<BuildResult>;
}

export type TransportConfig = SshTransportConfig | LocalTransportConfig;

export interface SshTransportConfig {
  type: 'ssh';
  host: string;
  port: number;
  username: string;
  privateKeyPath?: string;
  password?: string;
  passphrase?: string;
  readyTimeout?: number;
  keepaliveInterval?: number;
}

export interface LocalTransportConfig {
  type: 'local';
  rootDir?: string;
}

export interface ExecOptions {
  cwd?: string;
  timeout?: number;
  onStdout?: (chunk: string) => void;
  onStderr?: (chunk: string) => void;
}

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface Transport {
  readonly name: string;
  connect: (config: TransportConfig) => Observable<void>;
  disconnect: () => Observable<void>;
  exec: (command: string, opts?: ExecOptions) => Observable<string>;
  execSafe: (command: string, opts?: ExecOptions) => Observable<ExecResult>;
  uploadDirectory: (local: string, remote: string) => Observable<void>;
  uploadFile: (local: string, remote: string) => Observable<void>;
  exists: (remotePath: string) => Observable<boolean>;
}

export interface ServiceConfig {
  appName: string;
  serviceName: string;
  installPath: string;
  nodeVersion: string;
  env: Record<string, string>;
  restartIfRunning: boolean;
  user?: string;
  group?: string;
  execStart?: string;
}

export interface ServiceManager {
  readonly name: string;
  getType: () => ServiceManagerType;
  generateServiceFile: (config: ServiceConfig) => string;
  installService: (transport: Transport, config: ServiceConfig) => Observable<void>;
  startService: (transport: Transport, serviceName: string) => Observable<void>;
  stopService: (transport: Transport, serviceName: string) => Observable<void>;
  restartService: (transport: Transport, serviceName: string) => Observable<void>;
  enableService: (transport: Transport, serviceName: string) => Observable<void>;
  isActive: (transport: Transport, serviceName: string) => Observable<boolean>;
  getLogs: (transport: Transport, serviceName: string, lines?: number) => Observable<string>;
  streamLogs: (transport: Transport, serviceName: string, lines?: number) => Observable<string>;
}

export interface SecretsProvider {
  readonly name: string;
  resolve: (template: string) => Observable<string | null>;
}

export type ServiceManagerType = 'systemd' | 'pm2';

export type RunOnTarget = 'remote' | 'local';

export interface PreDeployCommand {
  command: string;
  description?: string;
  runOn?: RunOnTarget;
}

export interface PostDeployCommand {
  command: string;
  description?: string;
  runOn?: RunOnTarget;
}

export type PackageManagerType = 'apt' | 'yum' | 'dnf' | 'apk' | 'brew' | 'pacman' | 'zypper';

export type RemoteOsFamily = 'debian' | 'rhel' | 'alpine' | 'arch' | 'suse' | 'macos' | 'unknown';

export interface RemoteOsInfo {
  family: RemoteOsFamily;
  id: string;
  version: string;
  packageManager: PackageManagerType;
  prettyName: string;
}

export interface SystemDependencyConfig {
  check?: boolean;
  autoInstall?: boolean;
  apt?: string[];
  yum?: string[];
  dnf?: string[];
  apk?: string[];
  brew?: string[];
  pacman?: string[];
  zypper?: string[];
}

export interface ExtraFileConfig {
  source: string;
  destination?: string;
}

export interface VersioningConfig {
  enabled: boolean;
  keepReleases: number;
}

export interface VersionInfo {
  version: string;
  timestamp: string;
  date: string;
  path: string;
  isCurrent?: boolean;
}

export interface DeployConfig {
  transport: TransportConfig;
  appName: string;
  installPath: string;
  serviceName: string;
  nodeVersion: string;
  env: Record<string, string>;
  build: {
    enabled: boolean;
    target: string;
    configuration: string;
    extraArgs: string[];
  };
  packageJsonSource: 'root' | 'app' | 'none';
  npmInstallArgs: string[];
  restartIfRunning: boolean;
  outDir: string;
  serviceManager: ServiceManagerType;
  user?: string;
  group?: string;
  versioning: VersioningConfig;
  extraFiles: ExtraFileConfig[];
  preDeploy?: PreDeployCommand[];
  systemDependencies?: SystemDependencyConfig;
  postDeploy?: PostDeployCommand[];
}

export interface DeployConfigFile {
  global?: Partial<DeployConfig> & {
    transport?: TransportConfig;
    plugins?: string[];
    servicePrefix?: string;
  };
  apps?: Record<string, Partial<DeployConfig>>;
}

export interface ResolvedAppConfig extends DeployConfig {
  transport: TransportConfig;
  plugins?: string[];
}

export interface DeployContext {
  appName: string;
  config: ResolvedAppConfig;
  transport: Transport;
  serviceManager: ServiceManager;
  builder: BuildProvider;
  secrets: SecretsProvider;
  startTime: number;
  artifacts: Map<string, unknown>;
  osInfo?: RemoteOsInfo;
  log: (level: 'info' | 'warn' | 'error', msg: string) => void;
}

export interface DeployResult {
  appName: string;
  success: boolean;
  error?: string;
  duration: number;
  logs: Array<{ level: 'info' | 'warn' | 'error'; msg: string; timestamp: number }>;
}

export interface DeployPlan {
  appName: string;
  steps: Array<{ name: string; phase: string; description: string }>;
  config: ResolvedAppConfig;
}

export type PipelinePhase = 'build' | 'transfer' | 'install' | 'start' | 'verify';

export interface PipelineStep {
  name: string;
  phase: PipelinePhase;
  run: (ctx: DeployContext) => Observable<void>;
  rollback?: (ctx: DeployContext) => Observable<void>;
}

export interface DeployHooks {
  onBeforeBuild: (ctx: DeployContext) => Observable<void>;
  onAfterBuild: (ctx: DeployContext) => Observable<void>;
  onBeforeTransfer: (ctx: DeployContext) => Observable<void>;
  onAfterTransfer: (ctx: DeployContext) => Observable<void>;
  onBeforeInstall: (ctx: DeployContext) => Observable<void>;
  onAfterInstall: (ctx: DeployContext) => Observable<void>;
  onBeforeStart: (ctx: DeployContext) => Observable<void>;
  onAfterStart: (ctx: DeployContext) => Observable<void>;
  onError: (ctx: DeployContext, error: Error) => Observable<void>;
}

export interface RemotlyPlugin {
  name: string;
  version: string;
  hooks?: Partial<DeployHooks>;
  scanners?: Array<{ name: string; scanner: Scanner }>;
  builders?: Array<{ name: string; builder: BuildProvider }>;
  transports?: Array<{ name: string; transport: Transport }>;
  serviceManagers?: Array<{ name: string; manager: ServiceManager }>;
  secretsProviders?: Array<{ name: string; provider: SecretsProvider }>;
  setup?: (registry: PluginRegistry) => void;
}

export interface PluginRegistry {
  plugins: Map<string, RemotlyPlugin>;
  scanners: Map<string, Scanner>;
  builders: Map<string, BuildProvider>;
  transports: Map<string, Transport>;
  serviceManagers: Map<string, ServiceManager>;
  secretsProviders: Map<string, SecretsProvider>;
  globalHooks: Partial<DeployHooks>;
}

export interface DeployOptions {
  appName: string;
  configDir?: string;
  dryRun?: boolean;
  noBuild?: boolean;
  envFile?: string;
  extraEnv?: Record<string, string>;
}

export interface MultiDeployOptions {
  parallel?: boolean;
  limit?: number;
}

export interface DeployRequest {
  appName: string;
  options?: DeployOptions;
}

export interface LoadConfigOptions {
  envFile?: string;
  extraEnv?: Record<string, string>;
}

export interface ScannerOptions {
  appName?: string;
  kind?: AppKind;
}
