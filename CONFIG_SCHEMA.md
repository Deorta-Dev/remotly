# Configuration Reference — `.remotly-config/global.yml`

Complete reference of all YAML configuration parameters for `@deorta-dev/remotly`.

---

## Table of Contents

1. [File Structure](#1-file-structure)
2. [`global` — Global Settings](#2-global--global-settings)
   - [transport](#21-transport)
   - [nodeVersion](#22-nodeversion)
   - [servicePrefix](#23-serviceprefix)
   - [installPath](#24-installpath)
   - [build](#25-build)
   - [packageJsonSource](#26-packagejsonsource)
   - [npmInstallArgs](#27-npminstallargs)
   - [restartIfRunning](#28-restartifrunning)
   - [user & group](#29-user--group)
   - [env](#210-env)
    - [plugins](#211-plugins)
    - [serviceManager](#212-servicemanager)
    - [versioning](#213-versioning)
    - [extraFiles](#214-extrafiles)
    - [preDeploy](#215-predeploy)
    - [systemDependencies](#216-systemdependencies)
    - [postDeploy](#217-postdeploy)
3. [`apps` — Per-Application Overrides](#3-apps--per-application-overrides)
4. [Per-App Config Files](#4-per-app-config-files)
5. [Secrets & Placeholders](#5-secrets--placeholders)
6. [Transport Configurations](#6-transport-configurations)
7. [Environment Variables](#7-environment-variables)
8. [Full Example](#8-full-example)

---

## 1. File Structure

```
.remotly-config/
├── global.yml          ← Global configuration (required)
├── global.example.yml  ← Sample config (safe to commit)
├── api.yml             ← Per-app overrides for `api` (optional)
└── worker.yml          ← Per-app overrides for `worker` (optional)
```

> **Note:** The `.remotly-config/` directory is automatically added to `.gitignore` when you install the package (via `postinstall` script). Sensible defaults are provided.

**Resolution order** (later overrides earlier):

```
Internal defaults → global.yml 'global' → global.yml 'apps[name]' → {name}.yml → REMOTLY_* env → CLI flags
```

---

## 2. `global` — Global Settings

The `global` key contains settings that apply to all applications unless overridden.

### 2.1. `transport`

Connection settings for the remote server.

```yaml
global:
  transport:
    type: ssh                    # required — transport type
    host: "your-server.com"      # required — server hostname/IP
    port: 22                     # optional — SSH port (default: 22)
    username: "deploy"           # required — SSH user
    privateKeyPath: "~/.ssh/id_rsa"  # optional — path to private key
    password: ""                 # optional — SSH password (not recommended)
    passphrase: ""               # optional — key passphrase
    readyTimeout: 10000          # optional — connection timeout in ms
    keepaliveInterval: 10000     # optional — keepalive in ms
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `type` | `"ssh"` \| `"local"` | ✅ | — | Transport provider |
| `host` | `string` | ✅ | — | Remote server hostname or IP |
| `port` | `number` | ❌ | `22` | SSH port |
| `username` | `string` | ✅ | — | SSH authentication user |
| `privateKeyPath` | `string` | ❌ | — | Path to SSH private key (supports `~`) |
| `password` | `string` | ❌ | — | SSH password (use keys in production) |
| `passphrase` | `string` | ❌ | — | Passphrase for encrypted private key |
| `readyTimeout` | `number` | ❌ | `60000` | Connection timeout in ms |
| `keepaliveInterval` | `number` | ❌ | `5000` | Keepalive interval in ms |

**Notes:**
- Always prefer SSH key authentication over passwords in production
- The `privateKeyPath` supports tilde expansion (`~/.ssh/key`)
- For local testing, use `type: local`

---

### 2.2. `nodeVersion`

Node.js version to ensure on the remote server.

```yaml
global:
  nodeVersion: "20"              # optional — default: "20"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `nodeVersion` | `string` | ❌ | `"20"` | Node.js major version |

**Notes:**
- The pipeline checks `node --version` on the remote and installs the requested version if missing
- Uses NodeSource setup script (`setup_<version>.x`)

---

### 2.3. `servicePrefix`

Optional prefix for systemd service names.

```yaml
global:
  servicePrefix: "thott"         # optional — service name prefix
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `servicePrefix` | `string` | ❌ | `""` | Prefix added to service names |

**Example:** With `servicePrefix: "prod"` and app `api`, the service becomes `prod-api`.

---

### 2.4. `installPath`

Remote directory where the application will be installed.

```yaml
global:
  installPath: "/opt/services/{appName}"  # optional — default: "/opt/services/{appName}"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `installPath` | `string` | ❌ | `"/opt/services/{appName}"` | Remote install directory |

**Notes:**
- Supports `{appName}` placeholder which is replaced with the actual app name
- The pipeline creates `{installPath}/current/` on the remote server
- Built files go to `{installPath}/current/dist/`
- `package.json` goes to `{installPath}/current/package.json`

---

### 2.5. `build`

Build configuration for the application.

```yaml
global:
  build:
    enabled: true                 # optional — enable/disable build (default: true)
    target: "build"               # optional — build target (default: "build")
    configuration: "production"   # optional — build configuration (default: "production")
    extraArgs: []                 # optional — extra CLI arguments for build command
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `build.enabled` | `boolean` | ❌ | `true` | Whether to execute the build step |
| `build.target` | `string` | ❌ | `"build"` | Build target (e.g., for NX: `build`, `build-web`) |
| `build.configuration` | `string` | ❌ | `"production"` | Build configuration/profile |
| `build.extraArgs` | `string[]` | ❌ | `[]` | Extra CLI flags passed to the build command |

**Notes:**
- Set `enabled: false` to skip build if you compile manually
- For NX: `target: "build"` runs `nx build <app> --configuration=production`
- `extraArgs` example: `["--skip-nx-cache", "--parallel=3"]`

---

### 2.6. `packageJsonSource`

Controls which `package.json` is uploaded to the remote server.

```yaml
global:
  packageJsonSource: "root"       # optional — default: "root"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `packageJsonSource` | `"root"` \| `"app"` \| `"none"` | ❌ | `"root"` | Source of package.json to deploy |

**Values:**

| Value | Behavior |
|-------|----------|
| `"root"` | Upload `package.json` from project root (good for monorepos) |
| `"app"` | Upload `package.json` from the app's directory |
| `"none"` | Don't upload any `package.json` |

---

### 2.7. `npmInstallArgs`

Arguments passed to `npm install` on the remote server.

```yaml
global:
  npmInstallArgs: ["--omit=dev"]  # optional — default: ["--omit=dev"]
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `npmInstallArgs` | `string[]` | ❌ | `["--omit=dev"]` | Arguments for remote npm install |

**Examples:**
- `["--omit=dev"]` — skip dev dependencies (production)
- `["--omit=dev", "--ignore-scripts"]` — skip scripts
- `["--production"]` — legacy production flag
- `[]` — install all dependencies

---

### 2.8. `restartIfRunning`

Whether to restart the service if it's already running.

```yaml
global:
  restartIfRunning: true          # optional — default: true
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `restartIfRunning` | `boolean` | ❌ | `true` | Restart service if already active |

- `true`: Runs `systemctl restart <service>`
- `false`: Runs `systemctl start <service>` (fails if already running)

---

### 2.9. `user` & `group`

The system user and group that will run the service (Systemd only).

```yaml
global:
  user: "ubuntu"          # optional — default: "ubuntu"
  group: "ubuntu"         # optional — default: "ubuntu"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `user` | `string` | ❌ | `"ubuntu"` | Linux user for the service |
| `group` | `string` | ❌ | `"ubuntu"` | Linux group for the service |

**Notes:**
- Used in the `User=` and `Group=` directives of the Systemd unit file.
- Ensures the application doesn't run as root for better security.

---

### 2.10. `env`

Environment variables for the application service.

```yaml
global:
  env:
    NODE_ENV: "production"
    PORT: "${PORT}"              # resolved via secrets providers
    DATABASE_URL: "${DB_URL}"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `env` | `Record<string, string>` | ❌ | `{}` | Environment variables |

**Notes:**
- Values can contain `${VAR}` placeholders resolved by secrets providers
- These variables are written into the systemd service file's `Environment=` directives
- Supports per-app overrides

---

### 2.10. `plugins`

List of npm plugins to load for this deployment.

```yaml
global:
  plugins:
    - "@deorta-dev/remotly-plugin-nx"
    - "@deorta-dev/remotly-plugin-systemd"
    - "@deorta-dev/remotly-plugin-ssh"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `plugins` | `string[]` | ❌ | `[]` | Plugin package names |

**Notes:**
- Plugins must be installed in the project or globally
- Plugins are loaded via `require()` at runtime

---

### 2.11. `serviceManager`

**Optional.** Which process manager to use on the remote server. Auto-installed if missing.

```yaml
global:
  serviceManager: "systemd"         # "systemd" (default) or "pm2"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `serviceManager` | `"systemd"` \| `"pm2"` | ❌ | `"systemd"` | Process manager type |

**Notes:**
- `systemd`: Uses systemctl for service management (Linux). Requires root/sudo.
- `pm2`: Uses PM2 Node.js process manager. Auto-installed globally if not present via `npm install -g pm2`.
- The status and logs commands automatically detect the service manager and use the appropriate commands.

### 2.12. `versioning`

**Optional.** Enables timestamped release directories and rollback support.

```yaml
global:
  versioning:
    enabled: true                   # Enable versioning (default: false)
    keepReleases: 5                 # Number of old releases to keep (default: 5)
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `versioning.enabled` | `boolean` | ❌ | `false` | Enable versioned releases |
| `versioning.keepReleases` | `number` | ❌ | `5` | Number of old releases to keep (0 = keep all) |

**Pipeline behavior:**

When `enabled: true`:

1. `prepare-dir` creates `{installPath}/releases/{YYYYMMDDHHmmss}/` instead of just `{installPath}/current/`
2. `transfer` and `install` steps operate on the timestamped release directory
3. `symlink-current` creates/updates the `current → releases/{timestamp}` symlink
4. After symlink update, old releases beyond `keepReleases` are automatically cleaned up

**CLI usage:**

```bash
remotly versions api             # list all versions
remotly rollback api             # rollback to previous
remotly rollback api -v 20240711143000  # rollback to specific version
```

### 2.13. `extraFiles`

**Optional.** Additional files or directories to upload to the remote server.

```yaml
global:
  extraFiles:
    - source: "scripts/init.sh"              # relative project path
    - source: "scripts/"                     # entire directory
    - source: "config/app.json"
      destination: "/etc/myapp/config.json"  # custom remote destination
    - source: "static/"
      destination: "/var/www/assets/"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `extraFiles[].source` | `string` | ✅ | — | Source file/directory path (relative to project root) |
| `extraFiles[].destination` | `string` | ❌ | `{installPath}/current/{source}` | Remote destination path |

**Notes:**
- Supports both files and directories
- If `destination` is omitted, the file/directory is uploaded relative to the target install directory
- If the source is a directory, its contents are copied recursively
- The `upload-extra-files` pipeline step runs after the main transfer step
- Upload failures are logged as warnings and don't block the pipeline

### 2.14. `preDeploy`

**Optional.** Commands to execute **before** the build starts. Useful for preparing the remote environment.

```yaml
global:
  preDeploy:
    - command: "mkdir -p /var/log/{appName}"
      description: "Create application log directory"
      runOn: "remote"               # "remote" (default) or "local"

    - command: "echo 'Starting deployment of {appName}'"
      description: "Log start time"

    - command: "rm -rf /tmp/deploy-cache"
      description: "Clean temp files"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `preDeploy[].command` | `string` | ✅ | — | Shell command to execute |
| `preDeploy[].description` | `string` | ❌ | `command` | Human-readable description |
| `preDeploy[].runOn` | `"remote"` \| `"local"` | ❌ | `"remote"` | Where to execute the command |

**Notes:**
- Supports `{appName}` placeholder in the command string
- Runs in the order defined
- If a command fails (non-zero exit), the remaining pre-deploy commands still execute (logged as warnings)
- Use `runOn: "local"` for commands that should run on your machine (e.g., notifications)

---

### 2.15. `systemDependencies`

**Optional.** Check and optionally install system packages on the remote server. The deployer auto-detects the OS and package manager.

```yaml
global:
  systemDependencies:
    check: true                   # optional — enable checking (default: true when configured)
    autoInstall: false            # optional — auto-install missing packages (default: false)
    apt:                          # Ubuntu / Debian
      - xvfb
      - libgtk-3-0
      - libxi6
      - libnss3
      - libatk-bridge2.0-0
    yum:                          # Amazon Linux / CentOS / RHEL 7
      - xorg-x11-server-Xvfb
      - gtk3
      - libXi
    dnf:                          # Fedora / RHEL 8+
      - xvfb
      - gtk3
      - libXi
    apk:                          # Alpine Linux (Docker)
      - xvfb-run
      - gtk+3.0
    brew:                         # macOS (for local transport)
      - xvfb
    pacman:                       # Arch Linux
      - xvfb
      - gtk3
    zypper:                       # openSUSE
      - xvfb
      - gtk3
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `systemDependencies.check` | `boolean` | ❌ | `true` | Enable/disable checking |
| `systemDependencies.autoInstall` | `boolean` | ❌ | `false` | Auto-install missing packages (requires sudo) |
| `systemDependencies.apt` | `string[]` | ❌ | `[]` | Packages for apt (Debian/Ubuntu) |
| `systemDependencies.yum` | `string[]` | ❌ | `[]` | Packages for yum (RHEL/CentOS 7, Amazon Linux) |
| `systemDependencies.dnf` | `string[]` | ❌ | `[]` | Packages for dnf (Fedora/RHEL 8+) |
| `systemDependencies.apk` | `string[]` | ❌ | `[]` | Packages for apk (Alpine) |
| `systemDependencies.brew` | `string[]` | ❌ | `[]` | Packages for brew (macOS) |
| `systemDependencies.pacman` | `string[]` | ❌ | `[]` | Packages for pacman (Arch) |
| `systemDependencies.zypper` | `string[]` | ❌ | `[]` | Packages for zypper (openSUSE) |

**Pipeline behavior:**

1. After SSH connection and Node.js check, the system-dependencies step runs
2. Detects the remote OS by reading `/etc/os-release`
3. Matches the OS to a package manager family (debian → apt, rhel → yum/dnf, alpine → apk, etc.)
4. If packages are configured for the detected package manager, it checks which are installed
5. If some are missing:
   - `autoInstall: false` (default): logs a warning with the install command
   - `autoInstall: true`: runs the install command with sudo
6. If no packages are configured for that package manager, the step is skipped

**Error scenarios:**

| Scenario | Behavior |
|----------|----------|
| OS detection fails | Warning logged, step continues |
| No packages for detected PM | Info logged, step continues |
| Missing packages, autoInstall=false | Warning with manual install command |
| Missing packages, autoInstall=true | Attempts install, logs error on failure |
| Install command fails | Error logged, step continues |

**Example:** For a Puppeteer/Chromium app that needs graphical dependencies:

```yaml
systemDependencies:
  check: true
  autoInstall: true
  apt:
    - xvfb
    - libgtk-3-0
    - libgbm-dev
    - libnss3
    - libatk-bridge2.0-0
    - libasound2
    - libxkbcommon-x11-0
    - libxcomposite1
    - libxdamage1
    - libxrandr2
    - libgbm1
    - libpango-1.0-0
    - libcairo2
```

---

### 2.16. `postDeploy`

**Optional.** Commands to execute **after** the service is started and verified. Useful for post-deployment tasks.

```yaml
global:
  postDeploy:
    - command: "systemctl reload nginx"
      description: "Reload reverse proxy configuration"

    - command: "curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/health"
      description: "Health check endpoint"

    - command: "echo 'Deploy of {appName} completed at $(date)' >> /var/log/deployments.log"
      description: "Log deployment"

    - command: "curl -X POST https://hooks.slack.com/... -d '{\"text\":\"Deployed {appName}\"}'"
      description: "Slack notification"
      runOn: "local"
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `postDeploy[].command` | `string` | ✅ | — | Shell command to execute |
| `postDeploy[].description` | `string` | ❌ | `command` | Human-readable description |
| `postDeploy[].runOn` | `"remote"` \| `"local"` | ❌ | `"remote"` | Where to execute the command |

**Notes:**
- Supports `{appName}` placeholder
- Runs in the order defined
- All post-deploy commands run regardless of individual failures (warnings logged)
- Use `runOn: "local"` for notifications, webhooks, or CI/CD pipeline callbacks

---

## 3. `apps` — Per-Application Overrides

Override any `global` setting for specific applications.

```yaml
global:
  installPath: "/opt/services/{appName}"
  env:
    NODE_ENV: "production"

apps:
  api:
    installPath: "/opt/services/api-gateway"    # overrides global for 'api'
    env:
      PORT: "3000"                              # merged with global env
      NODE_ENV: "staging"                       # overrides global NODE_ENV
    preDeploy:
      - command: "echo 'Deploying API'"

  worker:
    build:
      enabled: false                            # don't build 'worker'
    env:
      PORT: "3001"
```

| Field | Type | Description |
|-------|------|-------------|
| `apps.<name>.*` | Same as `global.*` | Overrides any global setting for the named app |

---

## 4. Per-App Config Files

Create individual YAML files for app-specific overrides:

```yaml
# .remotly-config/api.yml
global:
  installPath: "/opt/services/api-gateway"
  env:
    PORT: "3000"
  preDeploy:
    - command: "echo 'Custom pre-deploy for API'"
```

**Convention:** `.remotly-config/{appName}.yml` or `.remotly-config/{appName}.yaml`

**Resolution order** (for app `api`):
1. Internal defaults
2. `global` section from `global.yml`
3. `apps.api` section from `global.yml`
4. `.remotly-config/api.yml` (highest YAML priority)

---

## 5. Secrets & Placeholders

Use `${VARIABLE_NAME}` syntax for sensitive values:

```yaml
env:
  DATABASE_PASSWORD: "${DB_PASS}"
  API_KEY: "${SECRET_API_KEY}"
  JWT_SECRET: "${JWT_SECRET}"
```

### Resolution chain

Providers are tried in order; the first non-null response wins. **Note:** `.env` files are also automatically interpolated into the YAML file itself before parsing.

| Order | Provider | Source |
|-------|----------|--------|
| 1 | `EnvProvider` | `process.env` |
| 2 | `DotenvProvider` | `.env`, `.env.local`, `.env.production` files |
| 3 | Plugin providers | AWS Secrets Manager, Vault, etc. |

### .gitignore

```gitignore
# .remotly-config/.gitignore
# Do not commit secrets — auto-managed by remotly postinstall
*.yml
!global.example.yml
```

> The `.remotly-config/` directory is automatically excluded from git when `@deorta-dev/remotly` is installed (via `postinstall` script).

---

## 6. Transport Configurations

### SSH Transport (`type: ssh`)

```yaml
transport:
  type: ssh
  host: "192.168.1.100"
  port: 22
  username: "deploy"
  privateKeyPath: "~/.ssh/production.pem"
  passphrase: ""                    # for encrypted keys
  readyTimeout: 15000               # connection timeout
  keepaliveInterval: 10000          # keep SSH alive
```

### Local Transport (`type: local`)

```yaml
transport:
  type: local
  rootDir: "/tmp/deploy-test"       # optional — local target directory
```

Useful for:
- Testing deployments locally
- Dry-run validation
- CI/CD pipelines that deploy to local containers

---

## 7. Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `REMOTLY_*` | Any `REMOTLY_` prefix maps to config keys | `REMOTLY_NODE_VERSION=22` |

**Example:**

```bash
export REMOTLY_NODE_VERSION=22
export REMOTLY_BUILD_CONFIGURATION=staging
remotly deploy --app api
```

These have higher priority than YAML config but lower than CLI flags.

---

## 8. Full Example

```yaml
# .remotly-config/global.yml
global:
  # ── Connection ──
  transport:
    type: ssh
    host: "your-server.com"
    port: 22
    username: "deploy"
    privateKeyPath: "~/.ssh/production.pem"
    readyTimeout: 10000
    keepaliveInterval: 10000

  # ── Runtime ──
  nodeVersion: "20"
  servicePrefix: "myapp"
  installPath: "/opt/services/{appName}"

  # ── Service Manager ──
  serviceManager: "systemd"          # "systemd" or "pm2"

  # ── Versioning (optional) ──
  versioning:
    enabled: true
    keepReleases: 5

  # ── Extra Files (optional) ──
  extraFiles:
    - source: "scripts/init.sh"
    - source: "config/"
      destination: "/etc/myapp/config/"

  # ── Build ──
  build:
    enabled: true
    target: "build"
    configuration: "production"
    extraArgs: ["--skip-nx-cache"]

  packageJsonSource: "root"
  npmInstallArgs: ["--omit=dev"]
  restartIfRunning: true

  # ── Environment ──
  env:
    NODE_ENV: "production"
    TZ: "UTC"

  # ── Plugins ──
  plugins:
    - "@deorta-dev/remotly-plugin-nx"
    - "@deorta-dev/remotly-plugin-systemd"
    - "@deorta-dev/remotly-plugin-ssh"

  # ── Pre-deploy (optional) ──
  preDeploy:
    - command: "mkdir -p /var/log/{appName}"
      description: "Create log directory"
    - command: "echo 'Starting deployment at $(date)' > /tmp/deploy-{appName}.log"
      description: "Log start time"

  # ── System Dependencies (optional) ──
  systemDependencies:
    check: true
    autoInstall: false
    apt:
      - xvfb
      - libgtk-3-0
      - libnss3
    yum:
      - xorg-x11-server-Xvfb
      - gtk3

  # ── Post-deploy (optional) ──
  postDeploy:
    - command: "systemctl reload nginx"
      description: "Reload nginx"
    - command: "curl -s -o /dev/null http://localhost:3000/health"
      description: "Health check"

apps:
  api-gateway:
    installPath: "/opt/services/api-gateway"
    build:
      target: "build-web"
    env:
      PORT: "3000"
      API_KEY: "${API_KEY}"

  background-worker:
    env:
      PORT: "3001"
    restartIfRunning: false

  cron-jobs:
    build:
      enabled: false
    env:
      SCHEDULER: "true"
```
