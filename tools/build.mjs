// Builds dist/Limelight-win32-x64. Works on Windows, macOS and Linux.
import { packager } from '@electron/packager'; import { execSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '..'), stage = path.join(root, 'dist', 'stage'); fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true }); fs.mkdirSync(stage, { recursive: true });
for (const f of ['main.js', 'preload.js', 'core', 'ui', 'assets', 'README.md', 'LICENSE', 'THIRD-PARTY.md']) fs.cpSync(path.join(root, f), path.join(stage, f), { recursive: true });
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); const electronVersion = pkg.devDependencies.electron; delete pkg.devDependencies; delete pkg.scripts; fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify(pkg, null, 2));
execSync('npm install --omit=dev --os=win32 --cpu=x64 --no-audit --no-fund --no-package-lock --ignore-scripts', { cwd: stage, stdio: 'inherit' });
const [out] = await packager({ dir: stage, out: path.join(root, 'dist'), name: 'Limelight', platform: 'win32', arch: 'x64', electronVersion, asar: false, prune: false, overwrite: true, icon: path.join(root, 'assets', 'icon.ico'), appCopyright: 'Copyright © 2026 Snib.bits', win32metadata: { CompanyName: 'Snib.bits', FileDescription: 'Limelight', ProductName: 'Limelight' } });
for (const f of fs.readdirSync(path.join(out, 'locales'))) if (!/^en-(US|GB)\.pak$/.test(f)) fs.rmSync(path.join(out, 'locales', f));
fs.rmSync(stage, { recursive: true, force: true }); console.log(out);
