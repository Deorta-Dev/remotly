import * as path from 'node:path';

import { of } from 'rxjs';

import type { DeployConfigFile } from '@/core/types';
import { ConfigError } from '@/core/errors';
import { fileExists, readFile } from '@/utils/file';
import type { ConfigProvider } from '@/config/types';

export const jsonConfigProvider = (): ConfigProvider => ({
  name: 'json',
  load: (configDir: string) => {
    const globalPath = path.join(configDir, 'global.json');
    if (!fileExists(globalPath)) {
      return of({});
    }
    try {
      const content = readFile(globalPath);
      const config = JSON.parse(content) as DeployConfigFile;
      return of(config);
    } catch (error) {
      throw new ConfigError(`Failed to parse JSON config: ${String(error)}`);
    }
  },
});
