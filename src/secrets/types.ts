import type { Observable } from 'rxjs';

export interface SecretsProvider {
  readonly name: string;
  resolve: (template: string) => Observable<string | null>;
}
