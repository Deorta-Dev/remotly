import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import type { RemoteOsInfo, RemoteOsFamily, PackageManagerType, Transport } from '@/core/types';

const detectFamily = (id: string, idLike: string): RemoteOsFamily => {
  const lower = (id + ' ' + idLike).toLowerCase();
  if (lower.includes('ubuntu') || lower.includes('debian')) return 'debian';
  if (lower.includes('alpine')) return 'alpine';
  if (lower.includes('arch')) return 'arch';
  if (lower.includes('suse') || lower.includes('opensuse')) return 'suse';
  if (lower.includes('macos') || lower.includes('darwin')) return 'macos';
  if (lower.includes('rhel') || lower.includes('centos') || lower.includes('amazon') || lower.includes('fedora') || lower.includes('rocky') || lower.includes('almalinux')) return 'rhel';
  return 'unknown';
};

const detectPackageManager = (family: RemoteOsFamily): PackageManagerType => {
  switch (family) {
    case 'debian': return 'apt';
    case 'rhel': return 'yum';
    case 'alpine': return 'apk';
    case 'arch': return 'pacman';
    case 'suse': return 'zypper';
    case 'macos': return 'brew';
    default: return 'apt';
  }
};

const parseOsRelease = (content: string): RemoteOsInfo => {
  const vars: Record<string, string> = {};

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;

    let key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    vars[key] = value;
  }

  const id = vars.ID ?? 'unknown';
  const version = vars.VERSION_ID ?? 'unknown';
  const idLike = vars.ID_LIKE ?? '';
  const prettyName = vars.PRETTY_NAME ?? id;
  const family = detectFamily(id, idLike);
  const packageManager = detectPackageManager(family);

  return { family, id, version, packageManager, prettyName };
};

export const detectRemoteOs = (transport: Transport): Observable<RemoteOsInfo> => {
  const commands = [
    'cat /etc/os-release 2>/dev/null',
    'cat /usr/lib/os-release 2>/dev/null',
    'cat /etc/*release 2>/dev/null | head -20',
  ];

  return transport.execSafe(commands[0]!).pipe(
    map((result) => {
      if (result.code === 0 && result.stdout.trim()) {
        return parseOsRelease(result.stdout);
      }
      throw new Error('os-release not found');
    }),
    catchError(() =>
      transport.execSafe(commands[1]!).pipe(
        map((result) => {
          if (result.code === 0 && result.stdout.trim()) {
            return parseOsRelease(result.stdout);
          }
          throw new Error('os-release not found');
        }),
        catchError(() =>
          transport.execSafe(commands[2]!).pipe(
            map((result) => {
              if (result.stdout.trim()) {
                return parseOsRelease(result.stdout);
              }
              return {
                family: 'unknown' as RemoteOsFamily,
                id: 'unknown',
                version: 'unknown',
                packageManager: 'apt' as PackageManagerType,
                prettyName: 'Unknown OS',
              };
            }),
          ),
        ),
      ),
    ),
  );
};

export const getPackageManagerCheckCommand = (
  pm: PackageManagerType,
  packages: string[],
): string => {
  switch (pm) {
    case 'apt':
      return `dpkg -l ${packages.join(' ')} 2>&1 | grep -E '^(ii|hi)' | wc -l`;
    case 'yum':
      return `rpm -q ${packages.join(' ')} 2>&1 | grep -v 'not installed' | wc -l`;
    case 'dnf':
      return `rpm -q ${packages.join(' ')} 2>&1 | grep -v 'not installed' | wc -l`;
    case 'apk':
      return `apk info -e ${packages.join(' ')} 2>&1 | grep -c 'exists'`;
    case 'pacman':
      return `pacman -Q ${packages.join(' ')} 2>&1 | wc -l`;
    case 'zypper':
      return `rpm -q ${packages.join(' ')} 2>&1 | grep -v 'not installed' | wc -l`;
    case 'brew':
      return `brew list ${packages.join(' ')} 2>&1 | wc -l`;
    default:
      return `echo "0"`;
  }
};

export const getPackageManagerInstallCommand = (
  pm: PackageManagerType,
  packages: string[],
): string => {
  const pkgs = packages.join(' ');
  switch (pm) {
    case 'apt':
      return `sudo apt-get update -qq && sudo apt-get install -y ${pkgs}`;
    case 'yum':
      return `sudo yum install -y ${pkgs}`;
    case 'dnf':
      return `sudo dnf install -y ${pkgs}`;
    case 'apk':
      return `sudo apk add ${pkgs}`;
    case 'pacman':
      return `sudo pacman -S --noconfirm ${pkgs}`;
    case 'zypper':
      return `sudo zypper install -y ${pkgs}`;
    case 'brew':
      return `brew install ${pkgs}`;
    default:
      return `echo "No package manager support for: ${pm}"`;
  }
};

export const formatMissingPackages = (
  osInfo: RemoteOsInfo,
  configPkgs: string[],
  installedCount: number,
): { missing: string[]; count: number } => {
  const expected = configPkgs.length;
  if (installedCount >= expected) {
    return { missing: [], count: 0 };
  }

  // We can't know exactly which ones are missing from just a count,
  // so return all as potentially missing. For precise checking,
  // we'd need per-package checks.
  return { missing: configPkgs, count: expected - installedCount };
};
