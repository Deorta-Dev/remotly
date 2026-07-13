import { firstValueFrom } from 'rxjs';

import { scanApps } from '@/scanner';
import { printAppsTable } from '@/cli/ui/table';

export const listCommand = () => {
  return async (options: { config?: string }): Promise<void> => {
    const apps = await firstValueFrom(scanApps(process.cwd()));

    if (apps.length === 0) {
      console.log('No applications found in the current directory.');
      return;
    }

    printAppsTable(apps);
  };
};
