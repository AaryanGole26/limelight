// Turns dist/Limelight-win32-x64 into one setup file. Needs NSIS (nsis.sourceforge.io, or "apt install nsis"). Run "npm run build" first.
import { execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '..'), src = path.join(root, 'dist', 'Limelight-win32-x64'), { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')), out = path.join(root, 'dist', `Limelight Setup ${version}.exe`);
if (!fs.existsSync(path.join(src, 'Limelight.exe'))) throw new Error('Build the app first: npm run build');
const files = [], dirs = []; let size = 0; const walk = (d) => { for (const e of fs.readdirSync(path.join(src, d), { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { dirs.push(p); walk(p); } else { files.push(p); size += fs.statSync(path.join(src, p)).size; } } }; walk('');
const win = (p) => p.split(path.sep).join('\\').replaceAll('$', '$$$$'), list = path.join(root, 'dist', 'uninstall.nsh');
// The app's own folder goes as a whole. Everything beside it is removed file by file.
const own = path.join('resources', 'app'), beside = (p) => p !== own && !p.startsWith(own + path.sep); fs.writeFileSync(list, '\uFEFF' + ['RMDir /r "$INSTDIR\\resources\\app"', ...files.filter(beside).map((p) => `Delete "$INSTDIR\\${win(p)}"`), ...dirs.filter(beside).reverse().map((p) => `RMDir "$INSTDIR\\${win(p)}"`)].join('\r\n'));
const makensis = ['C:\\Program Files (x86)\\NSIS\\makensis.exe', 'C:\\Program Files\\NSIS\\makensis.exe'].find((p) => fs.existsSync(p)) || 'makensis';
execFileSync(makensis, ['-V2', '-INPUTCHARSET', 'UTF8', `-DVERSION=${version}`, `-DROOT=${root}`, `-DSRC=${src}`, `-DLIST=${list}`, `-DOUT=${out}`, `-DSIZE=${Math.round(size / 1024)}`, path.join(root, 'tools', 'installer', 'limelight.nsi')], { stdio: 'inherit' }); fs.rmSync(list);
console.log(out, Math.round(fs.statSync(out).size / 1048576) + ' MB');
