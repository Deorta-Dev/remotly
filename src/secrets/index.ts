import { from, of, Observable } from 'rxjs';
import { mergeMap, reduce, map } from 'rxjs/operators';

import type { SecretsProvider } from './types';
import { isString, isPlainObject } from '@/utils/helpers';

const BUILTIN_PROVIDERS: SecretsProvider[] = [];

let providers: SecretsProvider[] = [...BUILTIN_PROVIDERS];

export const registerSecretsProvider = (provider: SecretsProvider): void => {
  const idx = providers.findIndex((p) => p.name === provider.name);
  if (idx >= 0) {
    providers[idx] = provider;
  } else {
    providers.push(provider);
  }
};

export const getSecretsProviders = (): SecretsProvider[] => [...providers];

export const resetSecretsProviders = (): void => {
  providers = [...BUILTIN_PROVIDERS];
};

const PLACEHOLDER_REGEX = /\$\{([^}]+)\}/g;

export const hasPlaceholders = (value: string): boolean => {
  return PLACEHOLDER_REGEX.test(value);
};

export const resolveSecretsInObject = (
  obj: unknown,
  resolvers: SecretsProvider[],
): any => {
  if (isString(obj)) {
    if (!hasPlaceholders(obj)) return of(obj);

    const placeholders: string[] = [];
    const regex = new RegExp(PLACEHOLDER_REGEX.source, 'g');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(obj)) !== null) {
      placeholders.push(match[0]!);
    }

    const unique = [...new Set(placeholders)];

    if (unique.length === 0) return of(obj);

    return from(unique).pipe(
      mergeMap((placeholder) => {
        const varName = placeholder.slice(2, -1);
        return from(resolvers).pipe(
          mergeMap((r) => r.resolve(varName)),
          reduce((acc: string | null, val) => acc ?? val, null as string | null),
          map((value): [string, string | null] => [placeholder, value]),
        );
      }),
      reduce(
        (acc: string, [placeholder, value]: [string, string | null]) => {
          if (value !== null) return acc.split(placeholder).join(value);
          return acc;
        },
        obj,
      ),
    );
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) return of([]);

    const items$ = obj.map((item) => resolveSecretsInObject(item, resolvers));

    return new Observable<unknown[]>((subscriber) => {
      let completed = 0;
      const result: unknown[] = [];

      if (items$.length === 0) {
        subscriber.next(result);
        subscriber.complete();
        return;
      }

      for (let i = 0; i < items$.length; i++) {
        const idx = i;
        const item$ = items$[idx]!;
        item$.subscribe({
          next: (resolved: unknown) => {
            result[idx] = resolved;
          },
          error: (err: unknown) => subscriber.error(err),
          complete: () => {
            completed++;
            if (completed === items$.length) {
              subscriber.next(result);
              subscriber.complete();
            }
          },
        });
      }
    });
  }

  if (isPlainObject(obj)) {
    const entries = Object.entries(obj);
    if (entries.length === 0) return of({});

    const resolvedEntries$ = entries.map(([key, value]) =>
      resolveSecretsInObject(value, resolvers).pipe(
        map((resolved: unknown) => [key, resolved] as [string, unknown]),
      ),
    );

    return new Observable<Record<string, unknown>>((subscriber) => {
      let completed = 0;
      const result: Record<string, unknown> = {};

      if (resolvedEntries$.length === 0) {
        subscriber.next(result);
        subscriber.complete();
        return;
      }

      for (let i = 0; i < resolvedEntries$.length; i++) {
        const entry$ = resolvedEntries$[i]!;
        const sub = entry$.subscribe({
          next: ([key, resolved]: [string, unknown]) => {
            result[key] = resolved;
          },
          error: (err: unknown) => subscriber.error(err),
          complete: () => {
            completed++;
            if (completed === resolvedEntries$.length) {
              subscriber.next(result);
              subscriber.complete();
            }
          },
        });
      }
    });
  }

  return of(obj);
};

export { envProvider } from './providers/env-provider';
export { dotenvProvider, clearDotenvCache } from './providers/dotenv-provider';
export { placeholderProvider, resolvePlaceholders } from './providers/placeholder-provider';
