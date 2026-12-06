import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const apiDir = path.join(root, 'app', 'api');
const apiBackupDir = path.join(root, '.api-static-backup');
const pagePath = path.join(root, 'app', 'page.tsx');
const originalPage = fs.readFileSync(pagePath, 'utf-8');

try {
  if (fs.existsSync(apiDir)) {
    fs.rmSync(apiBackupDir, { recursive: true, force: true });
    fs.renameSync(apiDir, apiBackupDir);
  }

  fs.writeFileSync(
    pagePath,
    originalPage.replace("export const dynamic = 'force-dynamic';", "export const dynamic = 'force-static';"),
    'utf-8'
  );

  fs.rmSync(path.join(root, '.next'), { recursive: true, force: true });

  execSync('npx next build', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      STATIC_EXPORT: 'true',
      NEXT_PUBLIC_STATIC_DEMO: 'true',
    },
  });

  const outDir = path.join(root, 'out');
  if (fs.existsSync(outDir)) {
    fs.writeFileSync(path.join(outDir, '.nojekyll'), '', 'utf-8');
  }
} finally {
  fs.writeFileSync(pagePath, originalPage, 'utf-8');
  if (fs.existsSync(apiBackupDir)) {
    fs.rmSync(apiDir, { recursive: true, force: true });
    fs.renameSync(apiBackupDir, apiDir);
  }
}
