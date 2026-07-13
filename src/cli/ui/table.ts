import type { ScannedApp, DeployResult } from '@/core/types';

export const printAppsTable = (apps: ScannedApp[]): void => {
  if (apps.length === 0) {
    console.log('No applications found.');
    return;
  }

  const namePad = Math.max(...apps.map((a) => a.name.length), 4) + 2;
  const kindPad = Math.max(...apps.map((a) => a.kind.length), 4) + 2;

  console.log('\n  Applications found:\n');
  console.log(`  ${'Name'.padEnd(namePad)} ${'Kind'.padEnd(kindPad)} ${'Output'.padEnd(20)} Root`);
  console.log(`  ${'─'.repeat(namePad)} ${'─'.repeat(kindPad)} ${'─'.repeat(20)} ${'─'.repeat(30)}`);

  for (const app of apps) {
    console.log(
      `  ${app.name.padEnd(namePad)} ${app.kind.padEnd(kindPad)} ${app.outDir.padEnd(20)} ${app.root}`,
    );
  }
  console.log();
};

export const printSummary = (results: DeployResult[]): void => {
  console.log('\n  Deploy Summary:\n');

  for (const result of results) {
    const icon = result.success ? '✓' : '✗';
    const color = result.success ? '\x1b[32m' : '\x1b[31m';
    const reset = '\x1b[0m';
    console.log(
      `  ${color}${icon}${reset} ${result.appName.padEnd(20)} ${result.success ? `Done in ${(result.duration / 1000).toFixed(1)}s` : result.error}`,
    );
  }

  const successCount = results.filter((r) => r.success).length;
  const failCount = results.filter((r) => !r.success).length;

  console.log(`\n  ${successCount} succeeded, ${failCount} failed\n`);
};

export const printBanner = (): void => {
  console.log(`
  ╔═══════════════════════════════════════════╗
  ║         @deorta-dev/remotly              ║
  ║         Remote Deploy Toolkit             ║
  ╚═══════════════════════════════════════════╝
  `);
};
