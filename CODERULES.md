# CODERULES.md — Coding Rules for @deorta-dev/remotly

## TypeScript
- `strict: true` in tsconfig
- `exactOptionalPropertyTypes: false` (for YAML compatibility)
- `noUncheckedIndexedAccess: true`
- Prefer `interface` over `type` for public APIs
- Use `type` for unions and tuples

## Imports
```typescript
// 1. Node builtins
import * as path from 'node:path';
import * as fs from 'node:fs';

// 2. External dependencies
import { Command } from 'commander';
import { Observable, of, from } from 'rxjs';
import { map, mergeMap } from 'rxjs/operators';

// 3. Internal modules (alias @/)
import { Deployer } from '@/core/deployer';
```

## Functional Programming
- NO classes — use factory functions
- NO Promises — use Observables
- NO async/await in library code — use RxJS operators
- `firstValueFrom` is ONLY for CLI boundary

## Naming
| Element | Convention | Example |
|---------|-----------|---------|
| Files | kebab-case | `ssh-transport.ts` |
| Functions | camelCase | `loadConfig()` |
| Factory functions | descriptive verb | `nxScanner()` |
| Interfaces | PascalCase | `Transport` |
| Types | PascalCase | `AppKind` |
| Constants | UPPER_SNAKE | `DEFAULT_STEPS` |

## Error Handling
```typescript
import { ConfigError, ConnectionError, BuildError } from '@/core/errors';
throw new ConfigError('message');
if (isRemotlyError(err)) { ... }
```

## Testing
- Use Vitest
- Pattern: `describe` → `it` → `expect`
- Use `firstValueFrom` from rxjs to bridge Observable → Promise in tests
