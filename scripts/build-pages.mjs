import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const nextDir = path.resolve(root, '.next');
const apiDir = path.resolve(root, 'app', 'api');
const backupApiDir = path.resolve(root, '.tmp_api_static_export');

fs.rmSync(nextDir, { recursive: true, force: true });

let movedApi = false;
if (fs.existsSync(apiDir)) {
  fs.rmSync(backupApiDir, { recursive: true, force: true });
  fs.renameSync(apiDir, backupApiDir);
  movedApi = true;
}

try {
  execSync('npx next build', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      STATIC_EXPORT: 'true',
    },
  });
} finally {
  if (movedApi && fs.existsSync(backupApiDir)) {
    fs.renameSync(backupApiDir, apiDir);
  }
}
