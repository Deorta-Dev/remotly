# @deorta-dev/remotly

**Remote Deploy Toolkit** — Automatización de despliegues para aplicaciones Node.js / NestJS en servidores remotos vía SSH con un dashboard moderno (TUI).

```bash
npm install -g @deorta-dev/remotly
remotly
```

---

## Inicio rápido

```bash
# 1. Abrir el dashboard interactivo
remotly

# O usar comandos directos:
# 2. Crear configuración
remotly init

# 3. Editar .remotly-config/global.yml con los datos del servidor

# 4. Desplegar
remotly deploy --app api
```

---

## Características

- 🚀 **Dashboard Interactivo**: Gestione todas sus aplicaciones desde una única interfaz en la terminal.
- 📁 **Soporte Nativo .env**: Interpolación automática de `${VAR_NAME}` desde archivos `.env` en sus configuraciones YAML.
- 📋 **Logs en Tiempo Real**: Visualice los logs de sus servicios remotos directamente en su consola.
- 🔒 **Listo para Sudo**: Soporte integrado para operaciones de sistema privilegiadas (systemd/PM2).
- 🔄 **Pipeline Secuencial**: Orden de ejecución garantizado para despliegues estables.
- ⏪ **Sistema de Rollback**: Recuperación instantánea a versiones anteriores.

---

## Documentación

- [Referencia de Configuración](CONFIG_SCHEMA.md) — Todos los parámetros YAML explicados
- [Comandos CLI](#comandos-cli)
- [API Programática](#api-programática)
- [Sistema de Plugins](#plugins)

---

## Comandos CLI

| Comando | Descripción |
|---------|-------------|
| `remotly` | Abre el dashboard interactivo (TUI) |
| `remotly deploy` | Desplegar aplicaciones en servidores remotos |
| `remotly list` | Listar aplicaciones disponibles |
| `remotly init` | Crear configuración global de deploy |
| `remotly init-app <name>` | Crear configuración por aplicación |
| `remotly status` | Ver estado de servicios desplegados |
| `remotly logs <app>` | Obtener/seguir logs de un servicio desplegado |
| `remotly versions <app>` | Listar versiones de despliegue disponibles |
| `remotly rollback <app>` | Revertir a una versión anterior |

### Opciones de `deploy`

| Flag | Descripción | Por defecto |
|------|-------------|-------------|
| `-a, --app <name>` | App a desplegar (repetible) | prompt |
| `-c, --config <dir>` | Directorio de configuración | `./.remotly-config` |
| `-p, --parallel` | Desplegar en paralelo | `false` |
| `--no-build` | Saltar paso de build | `false` |
| `--dry-run` | Vista previa sin ejecutar | `false` |
| `--env-file <path>` | Cargar archivo .env adicional | — |

### Opciones de `logs`

| Flag | Descripción | Por defecto |
|------|-------------|-------------|
| `-n, --lines <number>` | Número de líneas de log | `50` |
| `-f, --follow` | Ver logs en tiempo real (streaming) | `false` |
| `-c, --config <dir>` | Directorio de configuración | `./.remotly-config` |

### Códigos de salida

| Código | Significado |
|--------|-------------|
| 0 | Todos los deploys exitosos |
| 1 | Al menos un deploy falló |
| 2 | Error de configuración |
| 3 | Error de conexión SSH |

---

## Configuración

```yaml
# .remotly-config/global.yml
global:
  transport:
    type: ssh
    host: "tu-servidor.com"
    port: 22
    username: "deploy"
    privateKeyPath: "~/.ssh/id_rsa"

  nodeVersion: "20"
  installPath: "/opt/services/{appName}"

  # Gestor de servicios: "systemd" (por defecto) o "pm2"
  serviceManager: "systemd"

  # Opcional: comandos pre-deploy
  preDeploy:
    - command: "mkdir -p /var/log/{appName}"
      description: "Crear directorio de logs"

  # Opcional: dependencias del sistema
  systemDependencies:
    check: true
    apt:
      - libnss3

  # Opcional: comandos post-deploy
  postDeploy:
    - command: "systemctl reload nginx"
      description: "Recargar reverse proxy"

  # Opcional: versionado (releases con timestamp + rollback)
  versioning:
    enabled: true
    keepReleases: 5

  # Opcional: archivos/directorios extra a subir
  extraFiles:
    - source: "scripts/init.sh"
    - source: "config/"
      destination: "/etc/myapp/config/"

  env:
    NODE_ENV: "production"

apps:
  api:
    env:
      PORT: "3000"
```

**Orden de resolución:** Valores por defecto → `global` → `apps[appName]` → archivo por app → env `REMOTLY_*` → flags CLI

Ver [CONFIG_SCHEMA.md](CONFIG_SCHEMA.md) para la referencia completa de parámetros.

---

## API Programática

```typescript
import { deploy, deployMultiple, dryRun, scanApps, use } from '@deorta-dev/remotly';
import { firstValueFrom } from 'rxjs';

// Desplegar una app
const result = await firstValueFrom(deploy({ appName: 'api' }));
console.log(result.success); // true | false

// Desplegar múltiples
const results = await firstValueFrom(
  deployMultiple([
    { appName: 'api' },
    { appName: 'worker' },
  ], { parallel: true }),
);

// Vista previa
const plan = await firstValueFrom(dryRun({ appName: 'api' }));
console.log(plan.steps);
```

Todas las operaciones asíncronas retornan **RxJS Observables**. La única excepción son los manejadores de comandos CLI que usan `firstValueFrom` para puentear Observable → Promise.

---

## Pipeline

| # | Paso | Fase | Descripción |
|---|------|------|-------------|
| 1 | `pre-deploy-commands` | build | Ejecutar comandos pre-deploy (local/remoto) |
| 2 | `build` | build | Ejecutar sistema de build |
| 3 | `validate-output` | build | Verificar directorio de salida |
| 4 | `connect` | transfer | Conexión SSH |
| 5 | `ensure-node` | transfer | Verificar/instalar Node.js en remoto |
| 6 | `system-dependencies` | transfer | Verificar/instalar paquetes del sistema |
| 7 | `prepare-dir` | transfer | Crear directorios (o dir de release con versionado) |
| 8 | `transfer` | transfer | Subir archivos compilados |
| 9 | `upload-extra-files` | transfer | Subir archivos/directorios extra |
| 10 | `symlink-current` | transfer | Actualizar symlink `current` (solo versionado) |
| 11 | `install` | install | npm install remoto |
| 12 | `service-install` | install | Instalar servicio (systemd o PM2) |
| 13 | `service-start` | start | Iniciar/reiniciar servicio |
| 14 | `verify` | verify | Verificar que el servicio esté activo |
| 15 | `post-deploy-commands` | verify | Ejecutar comandos post-deploy (local/remoto) |

Cada fase tiene hooks `onBefore` y `onAfter` que los plugins pueden interceptar.

---

## Plugins

```typescript
import { use } from '@deorta-dev/remotly';
import { nxPlugin } from '@deorta-dev/remotly-plugin-nx';
import { systemdPlugin } from '@deorta-dev/remotly-plugin-systemd';
import { sshPlugin } from '@deorta-dev/remotly-plugin-ssh';

use(nxPlugin());
use(systemdPlugin());
use(sshPlugin());
```

### Plugins oficiales

| Paquete | Propósito |
|---------|-----------|
| `@deorta-dev/remotly-plugin-nx` | Scanner + builder para NX |
| `@deorta-dev/remotly-plugin-systemd` | Service manager systemd |
| `@deorta-dev/remotly-plugin-ssh` | Transporte SSH |
| `@deorta-dev/remotly-plugin-pm2` | Service manager PM2 |
| `@deorta-dev/remotly-plugin-docker` | Despliegue con Docker |

### Crear un plugin

```typescript
import type { RemotlyPlugin } from '@deorta-dev/remotly';
import { of } from 'rxjs';

export const myPlugin = (): RemotlyPlugin => ({
  name: 'mi-plugin',
  version: '1.0.0',
  hooks: {
    onAfterBuild: (ctx) => {
      ctx.log('info', `Build completado para ${ctx.appName}`);
      return of(void 0);
    },
  },
  transports: [
    {
      name: 'mi-transporte',
      transport: { /* ... */ },
    },
  ],
});
```

---

## Soporte PM2

Remotly soporta PM2 como alternativa a systemd para gestión de procesos. Configure `serviceManager: "pm2"`:

```yaml
global:
  serviceManager: "pm2"
```

PM2 se instala automáticamente en el servidor remoto si no está presente. El pipeline genera un archivo `ecosystem.config.js`.

## Versionado y Rollback

Active releases con timestamp para soportar rollback:

```yaml
global:
  versioning:
    enabled: true
    keepReleases: 5
```

Con el versionado activado, cada deploy crea un directorio con timestamp bajo `releases/{YYYYMMDDHHmmss}/`, y `current` se convierte en un symlink a la release activa. Las releases antiguas más allá de `keepReleases` se limpian automáticamente.

```bash
# Listar todas las versiones
remotly versions api

# Revertir a la versión anterior
remotly rollback api

# Revertir a una versión específica
remotly rollback api -v 20240711143000
```

## Archivos Extra

Suba archivos o directorios adicionales con el deploy:

```yaml
global:
  extraFiles:
    - source: "scripts/init.sh"              # ruta relativa del proyecto
    - source: "config/"
      destination: "/etc/myapp/config/"      # destino remoto (opcional)
```

Si se omite `destination`, el archivo se sube relativo al directorio de instalación destino.

## Secrets

Los placeholders `${NOMBRE_VAR}` se resuelven encadenando providers:

```yaml
env:
  DATABASE_URL: "${DB_PASSWORD}"
```

Orden: `process.env` → archivo `.env` → providers de plugins (AWS Secrets Manager, Vault, etc.)

---

## Arquitectura

```
Capa CLI (commander + inquirer + chalk)
    ↓
Capa Core (Deployer + PipelineRunner)
    ↓
Scanner → Builder → Transport → ServiceManager → Secrets
```

**Principios:**
- Programación funcional — sin clases, funciones factory
- RxJS Observables — sin Promises en código de librería
- Sin estado compartido — cada deploy es independiente
- Basado en plugins — todo es extensible

---

## Desarrollo

```bash
npm run build          # tsup (ESM + CJS + DTS)
npm run dev            # modo watch
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm test               # vitest
npm run test:coverage  # con reporte de cobertura
```

---

## Licencia

MIT — @deorta-dev
