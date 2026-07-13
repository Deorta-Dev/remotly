import type { Observable } from 'rxjs';

import type { ScannedApp } from '@/core/types';

export interface Scanner {
  readonly name: string;
  scan: (rootDir: string) => Observable<ScannedApp[]>;
}
