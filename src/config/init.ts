import * as path from 'node:path';
import * as fs from 'node:fs';

import { writeFile, dirExists } from '@/utils/file';

export const ensureGitignore = (): void => {
  const LINE_TO_ADD = '\n# remotly deploy config\n.remotly-config/\n';

  const findProjectRoot = (): string => {
    let dir = process.cwd();
    for (let i = 0; i < 10; i++) {
      if (fs.existsSync(path.join(dir, 'package.json'))) {
        return dir;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
    return process.cwd();
  };

  try {
    const projectRoot = findProjectRoot();
    const gitignorePath = path.join(projectRoot, '.gitignore');

    if (!fs.existsSync(gitignorePath)) {
      fs.writeFileSync(gitignorePath, LINE_TO_ADD.trimStart());
      return;
    }

    const content = fs.readFileSync(gitignorePath, 'utf-8');
    if (!content.includes('.remotly-config/')) {
      fs.appendFileSync(gitignorePath, LINE_TO_ADD);
    }
  } catch {
    // Silently fail — never block init
  }
};

const STARTER_GLOBAL = `# Remotly Global Configuration
global:
  # ── Server Connection ──
  transport:
    type: ssh
    host: "your-server.com"
    port: 22
    username: "deploy"
    privateKeyPath: "~/.ssh/id_rsa"

  # ── Runtime ──
  nodeVersion: "20"
  installPath: "/opt/services/{appName}"

  # ── Build ──
  build:
    enabled: true
    target: "build"
    configuration: "production"

  packageJsonSource: "root"
  npmInstallArgs: ["--omit=dev"]
  restartIfRunning: true

  # ── Environment ──
  env:
    NODE_ENV: "production"

  # ── Service Manager ──
  # Options: "systemd" (default) or "pm2"
  # serviceManager: "pm2"

  # ── Versioning (optional) ──
  # Enables timestamped releases and rollback support
  # versioning:
  #   enabled: true
  #   keepReleases: 5            # Number of old releases to keep

  # ── Extra Files (optional) ──
  # List of additional files/directories to upload
  # extraFiles:
  #   - source: "scripts/init.sh"
  #     destination: "/opt/scripts/"  # optional, defaults to project relative
  #   - source: "config/"
  #     destination: "/etc/myapp/config/"

  # ── Plugins ──
  plugins:
    - "@deorta-dev/remotly-plugin-ssh"
    - "@deorta-dev/remotly-plugin-systemd"

  # ── Pre-deploy Commands (optional) ──
  # Run before the build starts. Supports {appName} placeholder.
  # preDeploy:
  #   - command: "mkdir -p /var/log/{appName}"
  #     description: "Create log directory"
  #     runOn: "remote"            # "remote" (default) or "local"

  # ── System Dependencies (optional) ──
  # Checks and optionally installs system packages on the remote server.
  # The deployer auto-detects the OS package manager.
  # systemDependencies:
  #   check: true                  # Check if packages are installed
  #   autoInstall: false           # Auto-install missing packages (requires sudo)
  #   apt:                         # Ubuntu / Debian
  #     - xvfb
  #     - libgtk-3-0
  #     - libxi6
  #   yum:                         # Amazon Linux / CentOS / RHEL
  #     - xorg-x11-server-Xvfb
  #     - gtk3
  #   apk:                         # Alpine (Docker)
  #     - xvfb-run
  #     - gtk+3.0

  # ── Post-deploy Commands (optional) ──
  # Run after the service is started and verified. Supports {appName}.
  # postDeploy:
  #   - command: "systemctl reload nginx"
  #     description: "Reload reverse proxy"
  #   - command: "curl -s http://localhost:3000/health > /dev/null"
  #     description: "Health check"

apps: {}
`;

const STARTER_APP = `# Remotly App Configuration for {appName}
global:
  installPath: "/opt/services/{appName}"
  env:
    PORT: "3000"
`;

export const initGlobalConfig = (configDir: string): void => {
  if (!dirExists(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  const filePath = path.join(configDir, 'global.yml');
  writeFile(filePath, STARTER_GLOBAL);
  ensureGitignore();
};

export const initAppConfig = (appName: string, configDir: string): void => {
  if (!dirExists(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  const filePath = path.join(configDir, `${appName}.yml`);
  const content = STARTER_APP.replace(/{appName}/g, appName);
  writeFile(filePath, content);
  ensureGitignore();
};
