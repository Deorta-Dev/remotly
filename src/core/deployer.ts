import { Observable, from, of } from 'rxjs';
import { mergeMap, map, catchError, toArray } from 'rxjs/operators';

import type {
  DeployOptions,
  DeployResult,
  DeployPlan,
  PluginRegistry,
  DeployContext,
  ResolvedAppConfig,
  BuildProvider,
  Transport,
  ServiceManager,
  SecretsProvider,
  PipelineStep,
  VersionInfo,
} from './types';
import { ConfigError } from './errors';
import { createPipelineRunner, createDeployContext, DEFAULT_STEPS } from './pipeline';
import { loadConfig, resolveAppConfig } from '@/config';
import { scanApps } from '@/scanner';

export interface Deployer {
  deploy: (options: DeployOptions) => Observable<DeployResult>;
  deployMultiple: (
    requests: Array<{ appName: string; options?: DeployOptions }>,
    parallel?: boolean,
    limit?: number,
  ) => Observable<DeployResult[]>;
  dryRun: (options: DeployOptions) => Observable<DeployPlan>;
  listVersions: (appName: string, configDir?: string) => Observable<VersionInfo[]>;
  rollback: (appName: string, version?: string, configDir?: string) => Observable<DeployResult>;
}

const getProvider = <T>(map: Map<string, T>, name: string | undefined, fallbackName: string): T => {
  const key = name ?? fallbackName;
  const provider = map.get(key);
  if (!provider) {
    throw new ConfigError(`Provider '${key}' not registered. Install the corresponding plugin.`);
  }
  return provider;
};

export const createDeployer = (registry: PluginRegistry): Deployer => {
  const buildPipeline = (
    config: ResolvedAppConfig,
    extraSteps: PipelineStep[],
  ): { steps: PipelineStep[]; hooks: any } => {
    const steps = [...DEFAULT_STEPS, ...extraSteps];
    const hooks = registry.globalHooks;

    return { steps, hooks };
  };

  const resolveContext = (
    appName: string,
    scannerApp: { name: string; root: string; outDir: string; kind: string },
    configFile: any,
    options: DeployOptions,
  ): Observable<DeployContext> => {
    const resolvedConfig = resolveAppConfig(appName, configFile, scannerApp as any);

    if (options.noBuild) {
      resolvedConfig.build = { ...resolvedConfig.build, enabled: false };
    }

    const transportType = resolvedConfig.transport.type;
    const transport = getProvider(registry.transports, transportType, 'ssh');
    const serviceManager = getProvider(registry.serviceManagers, resolvedConfig.serviceManager, 'systemd');
    const builder = getProvider(registry.builders, 'nx', 'nx');

    const firstProvider = registry.secretsProviders.values().next().value;
    const secrets: SecretsProvider = firstProvider ?? {
      name: 'noop',
      resolve: (_template: string) => of(null),
    };

    const ctx = createDeployContext({
      appName,
      config: resolvedConfig,
      transport,
      serviceManager,
      builder,
      secrets,
    });

    return of(ctx);
  };

  const deploy = (options: DeployOptions): Observable<DeployResult> => {
    return scanApps(process.cwd(), { appName: options.appName }).pipe(
      mergeMap((apps) => {
        if (apps.length === 0) {
          throw new ConfigError(`App '${options.appName}' not found in scanned projects`);
        }
        const app = apps[0]!;
        return loadConfig(options.configDir).pipe(
          mergeMap((configFile) =>
            resolveContext(options.appName, app, configFile, options),
          ),
        );
      }),
      mergeMap((ctx) => {
        const { steps, hooks } = buildPipeline(ctx.config, []);
        const runner = createPipelineRunner(steps, hooks);
        return runner.run(ctx);
      }),
    );
  };

  const deployMultiple = (
    requests: Array<{ appName: string; options?: DeployOptions }>,
    parallel: boolean = false,
    limit: number = 3,
  ): Observable<DeployResult[]> => {
    if (!requests.length) return of([]);

    const deploy$ = from(requests).pipe(
      mergeMap((req) => deploy(req.options ?? { appName: req.appName }), parallel ? limit : 1),
      toArray(),
    );

    return deploy$;
  };

  const listVersions = (
    appName: string,
    configDir?: string,
  ): Observable<VersionInfo[]> => {
    return scanApps(process.cwd(), { appName }).pipe(
      mergeMap((apps) => {
        if (apps.length === 0) throw new ConfigError(`App '${appName}' not found`);
        const app = apps[0]!;
        return loadConfig(configDir).pipe(
          mergeMap((configFile) => {
            const resolvedConfig = resolveAppConfig(appName, configFile, app);
            const transport = getProvider(registry.transports, resolvedConfig.transport.type, 'ssh');
            return transport.connect(resolvedConfig.transport).pipe(
              mergeMap(() => {
                const releasesPath = `${resolvedConfig.installPath}/releases`;
                return transport.execSafe(`ls -1 "${releasesPath}" 2>/dev/null || true`).pipe(
                  mergeMap((listResult) => {
                    const dirs = listResult.stdout.trim().split('\n').filter(Boolean).sort();
                    if (dirs.length === 0) {
                      transport.disconnect().subscribe();
                      return of([]);
                    }
                    return from(dirs).pipe(
                      mergeMap((dir) =>
                        transport.execSafe(`stat -c '%Y' "${releasesPath}/${dir}" 2>/dev/null || echo 0`).pipe(
                          map((statResult) => {
                            const ts = parseInt(statResult.stdout.trim(), 10) || 0;
                            const date = ts > 0
                              ? new Date(ts * 1000).toISOString().replace('T', ' ').slice(0, 19)
                              : 'unknown';
                            return {
                              version: dir,
                              timestamp: dir,
                              date,
                              path: `${releasesPath}/${dir}`,
                            } as VersionInfo;
                          }),
                        ),
                      ),
                      toArray(),
                    );
                  }),
                  mergeMap((versions) => {
                    const sorted = versions.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
                    return transport.execSafe(`readlink -f "${resolvedConfig.installPath}/current"`).pipe(
                      map((linkResult) => {
                        const linkTarget = linkResult.stdout.trim();
                        const parts = linkTarget.split('/');
                        const currentVersion = parts[parts.length - 1] ?? null;
                        return sorted.map((v) => ({
                          ...v,
                          isCurrent: v.version === currentVersion,
                        }));
                      }),
                      catchError(() => of(sorted.map((v) => ({ ...v, isCurrent: false })))),
                      mergeMap((result) =>
                        transport.disconnect().pipe(map(() => result)),
                      ),
                    );
                  }),
                );
              }),
            );
          }),
        );
      }),
    );
  };

  const rollback = (
    appName: string,
    version?: string,
    configDir?: string,
  ): Observable<DeployResult> => {
    return scanApps(process.cwd(), { appName }).pipe(
      mergeMap((apps) => {
        if (apps.length === 0) throw new ConfigError(`App '${appName}' not found`);
        const app = apps[0]!;
        return loadConfig(configDir).pipe(
          mergeMap((configFile) => {
            const resolvedConfig = resolveAppConfig(appName, configFile, app);
            const transport = getProvider(registry.transports, resolvedConfig.transport.type, 'ssh');
            const serviceManager = getProvider(
              registry.serviceManagers,
              resolvedConfig.serviceManager,
              'systemd',
            );
            const startTime = Date.now();
            const logs: Array<{ level: 'info' | 'warn' | 'error'; msg: string; timestamp: number }> = [];
            const log = (level: 'info' | 'warn' | 'error', msg: string) => {
              logs.push({ level, msg, timestamp: Date.now() });
              const prefix = level === 'error' ? 'ERROR' : level === 'warn' ? 'WARN' : 'INFO';
              console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'](
                `[${appName}] ${prefix}: ${msg}`,
              );
            };

            return transport.connect(resolvedConfig.transport).pipe(
              mergeMap(() => {
                const releasesPath = `${resolvedConfig.installPath}/releases`;
                return transport.execSafe(`ls -1 "${releasesPath}" 2>/dev/null || true`).pipe(
                  mergeMap((listResult) => {
                    const dirs = listResult.stdout.trim().split('\n').filter(Boolean).sort();
                    if (dirs.length === 0) {
                      return transport.disconnect().pipe(
                        mergeMap(() => { throw new ConfigError('No releases found for rollback'); }),
                      );
                    }

                    let targetVersion: string;
                    if (version) {
                      if (!dirs.includes(version)) {
                        return transport.disconnect().pipe(
                          mergeMap(() => { throw new ConfigError(`Version '${version}' not found`); }),
                        );
                      }
                      targetVersion = version;
                    } else {
                      const currentIdx = dirs.length - 1;
                      if (currentIdx < 1) {
                        return transport.disconnect().pipe(
                          mergeMap(() => { throw new ConfigError('No previous version to rollback to'); }),
                        );
                      }
                      targetVersion = dirs[currentIdx - 1]!;
                    }

                    log('info', `Rolling back to version: ${targetVersion}`);
                    return transport
                      .exec(
                        `ln -sfn "${resolvedConfig.installPath}/releases/${targetVersion}" "${resolvedConfig.installPath}/current"`,
                      )
                      .pipe(
                        mergeMap(() => {
                          log('info', 'Symlink updated. Restarting service...');
                          if (resolvedConfig.restartIfRunning) {
                            return serviceManager.restartService(transport, resolvedConfig.serviceName);
                          }
                          return serviceManager.startService(transport, resolvedConfig.serviceName);
                        }),
                        mergeMap(() => serviceManager.isActive(transport, resolvedConfig.serviceName)),
                        mergeMap((active) => {
                          if (!active) {
                            log('error', 'Service failed to start after rollback');
                            return transport.disconnect().pipe(
                              mergeMap(() => of({
                                appName,
                                success: false,
                                error: 'Service failed to start after rollback',
                                duration: Date.now() - startTime,
                                logs,
                              })),
                            );
                          }
                          log('info', `Rollback to ${targetVersion} successful`);
                          return transport.disconnect().pipe(
                            mergeMap(() => of({
                              appName,
                              success: true,
                              duration: Date.now() - startTime,
                              logs,
                            })),
                          );
                        }),
                        catchError((err) =>
                          transport.disconnect().pipe(
                            mergeMap(() => of({
                              appName,
                              success: false,
                              error: err instanceof Error ? err.message : String(err),
                              duration: Date.now() - startTime,
                              logs,
                            })),
                          ),
                        ),
                      );
                  }),
                );
              }),
            );
          }),
        );
      }),
    );
  };

  const dryRun = (options: DeployOptions): Observable<DeployPlan> => {
    return scanApps(process.cwd(), { appName: options.appName }).pipe(
      mergeMap((apps) => {
        if (apps.length === 0) {
          throw new ConfigError(`App '${options.appName}' not found`);
        }
        const app = apps[0]!;
        return loadConfig(options.configDir).pipe(
          mergeMap((configFile) => {
            const resolvedConfig = resolveAppConfig(options.appName, configFile, app);
            const plan: DeployPlan = {
              appName: options.appName,
              steps: DEFAULT_STEPS.map((s) => ({
                name: s.name,
                phase: s.phase,
                description: `Execute: ${s.name}`,
              })),
              config: resolvedConfig,
            };
            return of(plan);
          }),
        );
      }),
    );
  };

  return { deploy, deployMultiple, dryRun, listVersions, rollback };
};

export { createPipelineRunner, createDeployContext, DEFAULT_STEPS } from './pipeline';
