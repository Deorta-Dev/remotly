import type { Observable } from 'rxjs';

import type { BuildOptions, BuildResult } from '@/core/types';

export interface BuildProvider {
  readonly name: string;
  build: (appName: string, options: BuildOptions) => Observable<BuildResult>;
}
