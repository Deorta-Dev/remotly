import { Observable, from, of, concat } from 'rxjs';
import { mergeMap, map, catchError, tap, reduce, concatMap } from 'rxjs/operators';
import * as path from 'node:path';

import type {
  DeployContext,
  DeployResult,
  PipelineStep,
  DeployHooks,
  PreDeployCommand,
  PostDeployCommand,
  ExtraFileConfig,
} from './types';
import { RemotlyError } from './errors';
import { detectRemoteOs, getPackageManagerCheckCommand, getPackageManagerInstallCommand } from '@/utils/remote-os';

const formatTimestamp = (): string => {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
};

const getTargetDir = (ctx: DeployContext): string => {
  const releaseTs = ctx.artifacts.get('releaseTimestamp') as string | undefined;
  if (releaseTs) {
    return `${ctx.config.installPath}/releases/${releaseTs}`;
  }
  return `${ctx.config.installPath}/current`;
};

const listReleases = (transport: any, installPath: string): Observable<string[]> => {
  return transport.execSafe(`ls -1 "${installPath}/releases/" 2>/dev/null || true`).pipe(
    map((result: any) =>
      result.stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .sort(),
    ),
  );
};

const cleanOldReleases = (ctx: DeployContext): Observable<void> => {
  const keep = ctx.config.versioning.keepReleases;
  if (!keep || keep < 0) return of(void 0);

  return listReleases(ctx.transport, ctx.config.installPath).pipe(
    mergeMap((releases) => {
      if (releases.length <= keep) return of(void 0);
      const toRemove = releases.slice(0, releases.length - keep);
      if (toRemove.length === 0) return of(void 0);
      ctx.log('info', `Cleaning ${toRemove.length} old release(s)`);
      return from(toRemove).pipe(
        mergeMap((rel) =>
          ctx.transport
            .execSafe(`rm -rf "${ctx.config.installPath}/releases/${rel}"`)
            .pipe(map(() => undefined)),
        ),
        reduce(() => undefined, undefined),
      );
    }),
  );
};

const createLogger = (appName: string) => {
  const logs: Array<{
    level: 'info' | 'warn' | 'error';
    msg: string;
    timestamp: number;
  }> = [];

  return {
    log: (level: 'info' | 'warn' | 'error', msg: string) => {
      logs.push({ level, msg, timestamp: Date.now() });
      if (level === 'error') {
        console.error(`[${appName}] ERROR: ${msg}`);
      } else if (level === 'warn') {
        console.warn(`[${appName}] WARN: ${msg}`);
      } else {
        console.log(`[${appName}] INFO: ${msg}`);
      }
    },
    getLogs: () => [...logs],
  };
};

const runHook = (
  hook: ((ctx: DeployContext) => Observable<void>) | undefined,
  ctx: DeployContext,
  hookName: string,
): Observable<void> => {
  if (!hook) return of(void 0);
  ctx.log('info', `Hook: ${hookName}`);
  return hook(ctx).pipe(
    catchError((error) => {
      ctx.log('warn', `Hook ${hookName} failed: ${String(error)}`);
      return of(void 0);
    }),
  );
};

const executeStep = (
  step: PipelineStep,
  ctx: DeployContext,
  hooks: Partial<DeployHooks>,
): Observable<void> => {
  ctx.log('info', `Step: ${step.name} (phase: ${step.phase})`);

  const phaseKey = step.phase.charAt(0).toUpperCase() + step.phase.slice(1);
  const preHookName = `onBefore${phaseKey}` as keyof DeployHooks;
  const postHookName = `onAfter${phaseKey}` as keyof DeployHooks;

  const preHook = hooks[preHookName] as ((ctx: DeployContext) => Observable<void>) | undefined;
  const postHook = hooks[postHookName] as ((ctx: DeployContext) => Observable<void>) | undefined;
  const errorHook = hooks.onError as
    | ((ctx: DeployContext, error: Error) => Observable<void>)
    | undefined;

  return concat(
    runHook(preHook, ctx, `pre:${step.phase}`),
    step.run(ctx).pipe(
      catchError((error) => {
        ctx.log('error', `Step ${step.name} failed: ${String(error)}`);

        const error$ = errorHook
          ? errorHook(ctx, error instanceof Error ? error : new Error(String(error)))
          : of(void 0);

        return error$.pipe(
          mergeMap(() => {
            if (step.rollback) {
              ctx.log('info', `Rollback: ${step.name}`);
              return step.rollback(ctx).pipe(
                catchError((rbError) => {
                  ctx.log('error', `Rollback failed: ${String(rbError)}`);
                  return of(void 0);
                }),
                mergeMap(() => {
                  throw error instanceof Error ? error : new RemotlyError(String(error));
                }),
              );
            }
            throw error instanceof Error ? error : new RemotlyError(String(error));
          }),
        );
      }),
    ),
    runHook(postHook, ctx, `post:${step.phase}`),
  );
};

export const createPipelineRunner = (steps: PipelineStep[], hooks: Partial<DeployHooks>) => {
  const run = (ctx: DeployContext): Observable<DeployResult> => {
    const baseResult: DeployResult = {
      appName: ctx.appName,
      success: false,
      duration: 0,
      logs: [],
    };

    return from(steps).pipe(
      concatMap((step) => executeStep(step, ctx, hooks)),
      reduce(() => true, true),
      mergeMap((_allPassed) => {
        const result: DeployResult = {
          appName: ctx.appName,
          success: true,
          duration: Date.now() - ctx.startTime,
          logs: (ctx.artifacts.get('logs') as Array<DeployResult['logs'][0]>) ?? [],
        };
        return of(result);
      }),
      catchError((error) => {
        const result: DeployResult = {
          appName: ctx.appName,
          success: false,
          error: error instanceof Error ? error.message : String(error),
          duration: Date.now() - ctx.startTime,
          logs: (ctx.artifacts.get('logs') as Array<DeployResult['logs'][0]>) ?? [],
        };
        return of(result);
      }),
    );
  };

  return { run };
};

export const createDeployContext = (
  params: Omit<DeployContext, 'startTime' | 'artifacts' | 'log'>,
): DeployContext => {
  const logger = createLogger(params.appName);
  const artifacts = new Map<string, unknown>();
  return {
    ...params,
    startTime: Date.now(),
    artifacts,
    log: (level, msg) => {
      logger.log(level, msg);
      const existingLogs = (artifacts.get('logs') as Array<{
        level: 'info' | 'warn' | 'error';
        msg: string;
        timestamp: number;
      }>) ?? [];
      existingLogs.push({ level, msg, timestamp: Date.now() });
      artifacts.set('logs', existingLogs);
    },
  };
};

const runPreDeployCommands = (ctx: DeployContext): Observable<void> => {
  const commands = ctx.config.preDeploy;
  if (!commands || commands.length === 0) return of(void 0);

  return from(commands).pipe(
    mergeMap((cmd: PreDeployCommand) => {
      const resolved = cmd.command.replace(/\{appName\}/g, ctx.appName);
      ctx.log('info', `Pre-deploy: ${cmd.description ?? resolved}`);
      const target = cmd.runOn ?? 'remote';
      if (target === 'local') {
        const { exec } = require('node:child_process');
        return new Observable<void>((sub) => {
          exec(resolved, (error: Error | null) => {
            if (error) {
              ctx.log('warn', `Pre-deploy local command failed: ${error.message}`);
            }
            sub.next();
            sub.complete();
          });
        });
      }
      return ctx.transport.exec(resolved).pipe(
        catchError((error) => {
          ctx.log('warn', `Pre-deploy remote command failed: ${String(error)}`);
          return of('');
        }),
        map(() => undefined),
      );
    }),
    reduce(() => undefined, undefined),
  );
};

const runPostDeployCommands = (ctx: DeployContext): Observable<void> => {
  const commands = ctx.config.postDeploy;
  if (!commands || commands.length === 0) return of(void 0);

  return from(commands).pipe(
    mergeMap((cmd: PostDeployCommand) => {
      const resolved = cmd.command.replace(/\{appName\}/g, ctx.appName);
      ctx.log('info', `Post-deploy: ${cmd.description ?? resolved}`);
      const target = cmd.runOn ?? 'remote';
      if (target === 'local') {
        const { exec } = require('node:child_process');
        return new Observable<void>((sub) => {
          exec(resolved, (error: Error | null) => {
            if (error) {
              ctx.log('warn', `Post-deploy local command failed: ${error.message}`);
            }
            sub.next();
            sub.complete();
          });
        });
      }
      return ctx.transport.exec(resolved).pipe(
        catchError((error) => {
          ctx.log('warn', `Post-deploy remote command failed: ${String(error)}`);
          return of('');
        }),
        map(() => undefined),
      );
    }),
    reduce(() => undefined, undefined),
  );
};

const checkSystemDependencies = (ctx: DeployContext): Observable<void> => {
  const deps = ctx.config.systemDependencies;
  if (!deps || !deps.check) return of(void 0);

  return detectRemoteOs(ctx.transport).pipe(
    mergeMap((osInfo) => {
      ctx.osInfo = osInfo;
      ctx.log('info', `Remote OS: ${osInfo.prettyName} (${osInfo.family}, ${osInfo.packageManager})`);

      const pm = osInfo.packageManager;
      const pkgList: string[] | undefined = (deps as any)[pm];

      if (!pkgList || pkgList.length === 0) {
        ctx.log('info', `No system dependencies configured for ${pm} package manager`);
        return of(void 0);
      }

      const checkCmd = getPackageManagerCheckCommand(pm, pkgList);
      return ctx.transport.execSafe(checkCmd).pipe(
        mergeMap((checkResult) => {
          const installedCount = parseInt(checkResult.stdout.trim(), 10) || 0;
          const total = pkgList.length;

          if (installedCount >= total) {
            ctx.log('info', `All ${total} system dependencies are installed`);
            return of(void 0);
          }

          const missing = total - installedCount;
          ctx.log('warn', `${missing}/${total} system dependencies missing for ${pm}`);

          if (!deps.autoInstall) {
            ctx.log('warn', `Missing packages: ${pkgList.join(', ')}`);
            ctx.log('warn', `Set systemDependencies.autoInstall: true to auto-install, or install manually:`);
            ctx.log('warn', `  ${getPackageManagerInstallCommand(pm, pkgList)}`);
            return of(void 0);
          }

          ctx.log('info', `Installing ${missing} missing system dependencies...`);
          const installCmd = getPackageManagerInstallCommand(pm, pkgList);
          return ctx.transport.exec(installCmd).pipe(
            tap(() => ctx.log('info', 'System dependencies installed successfully')),
            catchError((error) => {
              ctx.log('error', `Failed to install system dependencies: ${String(error)}`);
              ctx.log('error', `Try installing manually: ${getPackageManagerInstallCommand(pm, pkgList)}`);
              return of('');
            }),
            map(() => undefined),
          );
        }),
      );
    }),
    catchError((error) => {
      ctx.log('warn', `Could not detect remote OS: ${String(error)}`);
      return of(void 0);
    }),
  );
};

export const DEFAULT_STEPS: PipelineStep[] = [
  {
    name: 'pre-deploy-commands',
    phase: 'build',
    run: (ctx) => runPreDeployCommands(ctx),
  },
  {
    name: 'build',
    phase: 'build',
    run: (ctx) => {
      if (!ctx.config.build.enabled) return of(void 0);
      return ctx.builder.build(ctx.appName, {
        target: ctx.config.build.target,
        configuration: ctx.config.build.configuration,
        extraArgs: ctx.config.build.extraArgs,
        cwd: process.cwd(),
      }).pipe(map(() => undefined));
    },
  },
  {
    name: 'validate-output',
    phase: 'build',
    run: (ctx) => {
      ctx.log('info', `Output directory: ${ctx.config.outDir}`);
      return of(void 0);
    },
  },
  {
    name: 'connect',
    phase: 'transfer',
    run: (ctx) => ctx.transport.connect(ctx.config.transport),
  },
  {
    name: 'ensure-node',
    phase: 'transfer',
    run: (ctx) => {
      const version = ctx.config.nodeVersion;

      if (!version) {
        ctx.log('info', 'Skipping Node detection (no nodeVersion defined)');
        return of(void 0);
      }

      // Try multiple ways to detect node
      return ctx.transport.execSafe('node -v').pipe(
        mergeMap((result) => {
          if (result.code === 0 || result.stdout.includes('v')) {
            ctx.log('info', `Node detected on remote: ${result.stdout.trim()}`);
            return of(void 0);
          }

          ctx.log('info', `Node not found. Installing Node ${version} on remote...`);
          return ctx.transport
            .exec(
              `curl -fsSL https://deb.nodesource.com/setup_${version}.x | sudo -E bash - && sudo apt-get install -y nodejs`,
            )
            .pipe(
              map(() => undefined),
              catchError((err) => {
                ctx.log('warn', `Failed to install Node ${version}: ${String(err)}`);
                return of(void 0); // Silent recovery, maybe it works anyway or fails later gracefully
              }),
            );
        }),
      );
    },
  },
  {
    name: 'system-dependencies',
    phase: 'transfer',
    run: (ctx) => checkSystemDependencies(ctx),
  },
  {
    name: 'prepare-dir',
    phase: 'transfer',
    run: (ctx) => {
      const versioning = ctx.config.versioning.enabled;
      if (versioning) {
        const ts = formatTimestamp();
        ctx.artifacts.set('releaseTimestamp', ts);
        ctx.log('info', `Release timestamp: ${ts}`);
        return ctx.transport
          .exec(`mkdir -p "${ctx.config.installPath}/releases/${ts}"`)
          .pipe(map(() => undefined));
      }
      return ctx.transport.exec(`mkdir -p "${ctx.config.installPath}/current"`).pipe(
        map(() => undefined),
      );
    },
  },
  {
    name: 'transfer',
    phase: 'transfer',
    run: (ctx) => {
      const targetDir = getTargetDir(ctx);
      return ctx.transport.uploadDirectory(ctx.config.outDir, `${targetDir}/dist`).pipe(
        mergeMap(() =>
          ctx.transport.uploadFile(
            'package.json',
            `${targetDir}/package.json`,
          ),
        ),
        mergeMap(() => {
          if (ctx.config.packageJsonSource === 'none') return of(void 0);
          return ctx.transport
            .uploadFile(
              'package-lock.json',
              `${targetDir}/package-lock.json`,
            )
            .pipe(catchError(() => of(void 0)));
        }),
      );
    },
  },
  {
    name: 'upload-extra-files',
    phase: 'transfer',
    run: (ctx) => {
      const extraFiles = ctx.config.extraFiles;
      if (!extraFiles || extraFiles.length === 0) return of(void 0);
      const targetDir = getTargetDir(ctx);
      return from(extraFiles).pipe(
        mergeMap((ef: ExtraFileConfig) => {
          const source = ef.source;
          const dest = ef.destination
            ? ef.destination
            : path.join(targetDir, source);
          ctx.log('info', `Uploading extra: ${source} -> ${dest}`);
          return ctx.transport.uploadFile(source, dest).pipe(
            catchError(() =>
              ctx.transport.uploadDirectory(source, dest),
            ),
            catchError((err) => {
              ctx.log('warn', `Failed to upload extra file '${source}': ${String(err)}`);
              return of(void 0);
            }),
          );
        }),
        reduce(() => undefined, undefined),
      );
    },
  },
  {
    name: 'symlink-current',
    phase: 'transfer',
    run: (ctx) => {
      const releaseTs = ctx.artifacts.get('releaseTimestamp') as string | undefined;
      if (!releaseTs) return of(void 0);
      return ctx.transport
        .exec(
          `ln -sfn "${ctx.config.installPath}/releases/${releaseTs}" "${ctx.config.installPath}/current"`,
        )
        .pipe(
          mergeMap(() => cleanOldReleases(ctx)),
          map(() => undefined),
        );
    },
  },
  {
    name: 'install',
    phase: 'install',
    run: (ctx) => {
      const targetDir = getTargetDir(ctx);
      return ctx.transport
        .exec(
          `cd "${targetDir}" && npm install ${ctx.config.npmInstallArgs.join(' ')}`,
        )
        .pipe(map(() => undefined));
    },
  },
  {
    name: 'service-install',
    phase: 'install',
    run: (ctx) =>
      ctx.serviceManager.installService(ctx.transport, {
        appName: ctx.appName,
        serviceName: ctx.config.serviceName,
        installPath: ctx.config.installPath,
        nodeVersion: ctx.config.nodeVersion,
        env: ctx.config.env,
        restartIfRunning: ctx.config.restartIfRunning,
        user: ctx.config.user,
        group: ctx.config.group,
      }),
  },
  {
    name: 'service-start',
    phase: 'start',
    run: (ctx) => {
      if (ctx.config.restartIfRunning) {
        return ctx.serviceManager.restartService(ctx.transport, ctx.config.serviceName);
      }
      return ctx.serviceManager.startService(ctx.transport, ctx.config.serviceName);
    },
  },
  {
    name: 'verify',
    phase: 'verify',
    run: (ctx) =>
      ctx.serviceManager.isActive(ctx.transport, ctx.config.serviceName).pipe(
        mergeMap((active) => {
          if (active) {
            ctx.log('info', `Service ${ctx.config.serviceName} is active`);
            return of(void 0);
          }
          return ctx.serviceManager
            .getLogs(ctx.transport, ctx.config.serviceName, 20)
            .pipe(
              tap((logs) => ctx.log('error', `Service logs:\n${logs}`)),
              mergeMap(() => {
                throw new Error(`Service ${ctx.config.serviceName} is not active`);
              }),
            );
        }),
      ),
  },
  {
    name: 'post-deploy-commands',
    phase: 'verify',
    run: (ctx) => runPostDeployCommands(ctx),
  },
];
