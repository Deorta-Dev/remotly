import type { ScannedApp } from '@/core/types';

export const selectApps = async (apps: ScannedApp[]): Promise<string[]> => {
  try {
    const inquirer = require('inquirer');
    const { selectedApps } = await inquirer.default.prompt([
      {
        type: 'checkbox',
        name: 'selectedApps',
        message: 'Select applications to deploy:',
        choices: apps.map((app) => ({
          name: `${app.name} (${app.kind})`,
          value: app.name,
          checked: false,
        })),
        validate: (answer: string[]) => {
          if (answer.length === 0) return 'Select at least one application';
          return true;
        },
      },
    ]);
    return selectedApps as string[];
  } catch {
    /* fallback if inquirer not available */
    console.log('\nAvailable apps:');
    apps.forEach((app, i) => console.log(`  ${i + 1}. ${app.name} (${app.kind})`));
    return [];
  }
};

export const confirmDeploy = async (appNames: string[]): Promise<boolean> => {
  try {
    const inquirer = require('inquirer');
    const { confirmed } = await inquirer.default.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: `Deploy ${appNames.length} application(s)?`,
        default: false,
      },
    ]);
    return confirmed as boolean;
  } catch {
    console.log(`\nReady to deploy: ${appNames.join(', ')}`);
    return true;
  }
};

export const selectParallel = async (): Promise<boolean> => {
  try {
    const inquirer = require('inquirer');
    const { parallel } = await inquirer.default.prompt([
      {
        type: 'confirm',
        name: 'parallel',
        message: 'Deploy in parallel?',
        default: false,
      },
    ]);
    return parallel as boolean;
  } catch {
    return false;
  }
};
