import type { BuildProvider } from './types';

const BUILTIN_BUILDERS: BuildProvider[] = [];

let builders: BuildProvider[] = [...BUILTIN_BUILDERS];

export const registerBuilder = (builder: BuildProvider): void => {
  const idx = builders.findIndex((b) => b.name === builder.name);
  if (idx >= 0) {
    builders[idx] = builder;
  } else {
    builders.push(builder);
  }
};

export const getBuilders = (): BuildProvider[] => [...builders];

export const resetBuilders = (): void => {
  builders = [...BUILTIN_BUILDERS];
};

export { nxBuilder } from './providers/nx-builder';
export { scriptBuilder } from './providers/script-builder';
