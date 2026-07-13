import type { PluginRegistry, RemotlyPlugin } from './types';
import type { DeployHooks, Scanner, BuildProvider, Transport, ServiceManager, SecretsProvider } from './types';

export const createPluginRegistry = (): PluginRegistry => {
  const registry: PluginRegistry = {
    plugins: new Map<string, RemotlyPlugin>(),
    scanners: new Map<string, Scanner>(),
    builders: new Map<string, BuildProvider>(),
    transports: new Map<string, Transport>(),
    serviceManagers: new Map<string, ServiceManager>(),
    secretsProviders: new Map<string, SecretsProvider>(),
    globalHooks: {},
  };

  return registry;
};

export const registerPlugin = (
  registry: PluginRegistry,
  plugin: RemotlyPlugin,
): void => {
  if (registry.plugins.has(plugin.name)) {
    return; // already registered
  }

  registry.plugins.set(plugin.name, plugin);

  if (plugin.scanners) {
    for (const { name, scanner } of plugin.scanners) {
      registry.scanners.set(name, scanner);
    }
  }

  if (plugin.builders) {
    for (const { name, builder } of plugin.builders) {
      registry.builders.set(name, builder);
    }
  }

  if (plugin.transports) {
    for (const { name, transport } of plugin.transports) {
      registry.transports.set(name, transport);
    }
  }

  if (plugin.serviceManagers) {
    for (const { name, manager } of plugin.serviceManagers) {
      registry.serviceManagers.set(name, manager);
    }
  }

  if (plugin.secretsProviders) {
    for (const { name, provider } of plugin.secretsProviders) {
      registry.secretsProviders.set(name, provider);
    }
  }

  if (plugin.hooks) {
    registry.globalHooks = {
      ...registry.globalHooks,
      ...plugin.hooks,
    } as DeployHooks;
  }

  if (plugin.setup) {
    plugin.setup(registry);
  }
};

export const getPlugin = (
  registry: PluginRegistry,
  name: string,
): RemotlyPlugin | undefined => {
  return registry.plugins.get(name);
};

export const getPlugins = (registry: PluginRegistry): RemotlyPlugin[] => {
  return Array.from(registry.plugins.values());
};

export const registerScannerToRegistry = (
  registry: PluginRegistry,
  name: string,
  scanner: Scanner,
): void => {
  registry.scanners.set(name, scanner);
};

export const registerBuilderToRegistry = (
  registry: PluginRegistry,
  name: string,
  builder: BuildProvider,
): void => {
  registry.builders.set(name, builder);
};

export const registerTransportToRegistry = (
  registry: PluginRegistry,
  name: string,
  transport: Transport,
): void => {
  registry.transports.set(name, transport);
};

export const registerServiceManagerToRegistry = (
  registry: PluginRegistry,
  name: string,
  manager: ServiceManager,
): void => {
  registry.serviceManagers.set(name, manager);
};

export const registerSecretsProviderToRegistry = (
  registry: PluginRegistry,
  name: string,
  provider: SecretsProvider,
): void => {
  registry.secretsProviders.set(name, provider);
};
