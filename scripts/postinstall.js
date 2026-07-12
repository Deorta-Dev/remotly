/**
 * postinstall.js
 * 
 * Ensures .remotly-config/ is excluded from git in the consumer project.
 * Runs after `npm install @deorta-dev/remotly`.
 */
const fs = require('fs');
const path = require('path');

const LINE_TO_ADD = '\n# remotly deploy config\n.remotly-config/\n';

// Find the consumer's project root (parent of node_modules)
const resolveProjectRoot = () => {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const parent = path.dirname(dir);
    if (parent === dir) break;
    if (fs.existsSync(path.join(dir, 'package.json'))) {
      return dir;
    }
    dir = parent;
  }
  // Fallback: look for node_modules in ancestors
  dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const parent = path.dirname(dir);
    if (parent === dir) break;
    if (fs.existsSync(path.join(parent, 'node_modules'))) {
      return parent;
    }
    dir = parent;
  }
  return process.cwd();
};

const ensureGitignore = () => {
  try {
    const projectRoot = resolveProjectRoot();
    const gitignorePath = path.join(projectRoot, '.gitignore');

    // Check if .gitignore exists
    if (!fs.existsSync(gitignorePath)) {
      // Create it
      fs.writeFileSync(gitignorePath, LINE_TO_ADD.trimStart());
      console.log('[remotly] Created .gitignore with .remotly-config/ exclusion');
      return;
    }

    const content = fs.readFileSync(gitignorePath, 'utf-8');

    // Check if already excluded
    if (content.includes('.remotly-config/')) {
      return; // Already excluded
    }

    // Append exclusion
    fs.appendFileSync(gitignorePath, LINE_TO_ADD);
    console.log('[remotly] Added .remotly-config/ to .gitignore');
  } catch (error) {
    // Silently fail — postinstall should never block installation
    console.warn('[remotly] Could not update .gitignore:', error.message);
  }
};

ensureGitignore();
