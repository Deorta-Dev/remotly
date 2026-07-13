import { from } from 'rxjs';
import { mergeMap, reduce, map } from 'rxjs/operators';

import type { ScannedApp, ScannerOptions } from '@/core/types';
import { ScannerError } from '@/core/errors';
import { nxScanner } from './scanners/nx-scanner';
import { singleAppScanner } from './scanners/single-app-scanner';
import type { Scanner } from './types';

const BUILTIN_SCANNERS: Scanner[] = [nxScanner(), singleAppScanner()];

let scanners: Scanner[] = [...BUILTIN_SCANNERS];

export const registerScanner = (scanner: Scanner): void => {
  scanners.push(scanner);
};

export const getScanners = (): Scanner[] => [...scanners];

export const resetScanners = (): void => {
  scanners = [...BUILTIN_SCANNERS];
};

export const scanApps = (rootDir: string, _options?: ScannerOptions) => {
  if (!scanners.length) {
    throw new ScannerError('No scanners registered');
  }

  const { appName, kind } = _options ?? {};

  return from(scanners).pipe(
    mergeMap((scanner) => scanner.scan(rootDir)),
    reduce((acc: ScannedApp[], apps) => {
      let filtered = apps;
      if (appName) filtered = filtered.filter((a) => a.name === appName);
      if (kind) filtered = filtered.filter((a) => a.kind === kind);
      return [...acc, ...filtered];
    }, [] as ScannedApp[]),
  );
};
