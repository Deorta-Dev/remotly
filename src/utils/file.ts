import * as fs from 'node:fs';
import * as path from 'node:path';

export const findFiles = (rootDir: string, pattern: string): string[] => {
  const results: string[] = [];

  const walk = (dir: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
          walk(fullPath);
        }
      } else if (entry.isFile() && entry.name === pattern) {
        results.push(fullPath);
      }
    }
  };

  walk(rootDir);
  return results;
};

export const walkDir = (
  rootDir: string,
  filter?: (entry: fs.Dirent) => boolean,
): string[] => {
  const results: string[] = [];

  const walk = (dir: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        if (filter ? filter(entry) : true) {
          results.push(fullPath);
        }
      }
    }
  };

  walk(rootDir);
  return results;
};

export const fileExists = (filePath: string): boolean => {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
};

export const dirExists = (dirPath: string): boolean => {
  try {
    return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
};

export const readFile = (filePath: string): string => {
  return fs.readFileSync(filePath, 'utf-8');
};

export const writeFile = (filePath: string, content: string): void => {
  const dir = path.dirname(filePath);
  if (!dirExists(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, content, 'utf-8');
};

export const resolvePackageJson = (rootDir: string): Record<string, unknown> | null => {
  const pkgPath = path.join(rootDir, 'package.json');
  if (fileExists(pkgPath)) {
    return JSON.parse(readFile(pkgPath)) as Record<string, unknown>;
  }
  return null;
};
