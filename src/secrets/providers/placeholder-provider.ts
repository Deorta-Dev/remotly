import { from, Observable } from 'rxjs';
import { mergeMap, reduce, map } from 'rxjs/operators';

import type { SecretsProvider } from '@/secrets/types';

const PLACEHOLDER_REGEX = /\$\{([^}]+)\}/g;

export const placeholderRegex = PLACEHOLDER_REGEX;

export const resolvePlaceholders = (
  template: string,
  resolvers: SecretsProvider[],
) => {
  const placeholders: string[] = [];
  let match: RegExpExecArray | null;

  const regex = new RegExp(PLACEHOLDER_REGEX.source, 'g');
  while ((match = regex.exec(template)) !== null) {
    placeholders.push(match[0]!);
  }

  if (placeholders.length === 0) {
    return from([template]);
  }

  const uniquePlaceholders = [...new Set(placeholders)];

  const resolveOne = (placeholder: string): Observable<string | null> => {
    const innerVar = placeholder.slice(2, -1);
    return from(resolvers).pipe(
      mergeMap((resolver) => resolver.resolve(innerVar)),
      reduce((acc: string | null, val: string | null) => {
        if (acc !== null) return acc;
        return val;
      }, null as string | null),
    );
  };

  const resolveAll = from(uniquePlaceholders).pipe(
    mergeMap((placeholder: string) =>
      resolveOne(placeholder).pipe(
        map((value: string | null) => ({ placeholder, value })),
      ),
    ),
    reduce(
      (
        acc: Map<string, string | null>,
        item: { placeholder: string; value: string | null },
      ) => {
        acc.set(item.placeholder, item.value);
        return acc;
      },
      new Map<string, string | null>(),
    ),
    map((resolvedMap: Map<string, string | null>) => {
      let result = template;
      for (const [key, value] of resolvedMap) {
        if (value !== null) {
          result = result.split(key).join(value);
        }
      }
      return result;
    }),
  );

  return resolveAll;
};

export const placeholderProvider = (resolvers: SecretsProvider[]): SecretsProvider => ({
  name: 'placeholder-resolver',
  resolve: (template: string) => {
    return resolvePlaceholders(template, resolvers);
  },
});
