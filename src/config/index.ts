export { loadConfig, setConfigProvider, getConfigProvider } from './loader';
export { resolveAppConfig, deepMerge, resolveEnvVars } from './resolver';
export { initGlobalConfig, initAppConfig, ensureGitignore } from './init';
export type { ConfigProvider, ConfigInitOptions } from './types';
export { yamlConfigProvider } from './providers/yaml-provider';
export { jsonConfigProvider } from './providers/json-provider';
