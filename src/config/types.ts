import type { Observable } from 'rxjs';

import type { DeployConfigFile } from '@/core/types';

export interface ConfigProvider {
  readonly name: string;
  load: (configDir: string) => Observable<DeployConfigFile>;
}

export interface ConfigInitOptions {
  appName?: string;
  template?: string;
}
