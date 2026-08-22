# @deorta-dev/remotly

## 2.1.0

### Minor Changes

- **Dashboard (TUI)**: New interactive terminal interface for managing all applications.
- **Native .env Support**: Automatic interpolation of `${VAR_NAME}` from `.env` files into YAML configurations.
- **Real-time Logs**: Added `-f/--follow` support to `remotly logs` for streaming logs from remote servers.
- **SSH Stability**: Increased timeouts, aggressive keep-alives, and automatic retry logic for robust connections.
- **Sudo Support**: Built-in `sudo` integration for system operations (systemd/PM2).
- **Sequential Pipeline**: Switched to `concatMap` to guarantee strict serial execution of deployment steps.
- **Nx Builder**: Fixed redundant `--target` flag and improved build error reporting with combined output.

## 2.0.0

### Major Changes

- test: update YAML provider test to reflect new default config structure
- test: update YAML provider test to reflect new default config structure

## 1.0.0

### Major Changes

- Add CODERULES.md, fix README typo, and bump version to 0.1.1

## 0.1.1

### Patch Changes

- init
