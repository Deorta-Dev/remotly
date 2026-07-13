import type { ServiceManager } from './types';

const BUILTIN_MANAGERS: ServiceManager[] = [];

let managers: ServiceManager[] = [...BUILTIN_MANAGERS];

export const registerServiceManager = (manager: ServiceManager): void => {
  const idx = managers.findIndex((m) => m.name === manager.name);
  if (idx >= 0) {
    managers[idx] = manager;
  } else {
    managers.push(manager);
  }
};

export const getServiceManagers = (): ServiceManager[] => [...managers];

export const resetServiceManagers = (): void => {
  managers = [...BUILTIN_MANAGERS];
};

export { systemdManager } from './managers/systemd-manager';
export { pm2Manager } from './managers/pm2-manager';
