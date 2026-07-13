import { of } from 'rxjs';

import type { SecretsProvider } from '@/secrets/types';

export const envProvider = (): SecretsProvider => ({
  name: 'env',
  resolve: (template: string) => {
    const varName = template.replace(/^\${(.+)}$/, '$1');
    if (varName === template) return of(null);

    const value = process.env[varName];
    if (value !== undefined && value !== '') {
      return of(value);
    }

    return of(null);
  },
});
