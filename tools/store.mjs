// Turns dist/Limelight-win32-x64 into the Microsoft Store package. Run "npm run build" first.
//   dist/Limelight-store        the package's contents; can be tried on a PC in Developer Mode (see tools/store/README.md)
//   dist/Limelight-<v>.msix     the file to upload. Needs the Windows SDK, and the app's identity from Partner Center in tools/store/identity.json
import { execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, 'dist'), src = path.join(dist, 'Limelight-win32-x64'), out = path.join(dist, 'Limelight-store'), here = path.join(root, 'tools', 'store');
if (!fs.existsSync(path.join(src, 'Limelight.exe'))) throw new Error('Build the app first: npm run build');
const { version, description } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')), id = JSON.parse(fs.readFileSync(path.join(here, 'identity.json'), 'utf8')), ready = !!(id.name && id.publisher);
// The Store doesn't take versions that start with 0, and keeps the fourth number for itself: 0.9.4 becomes 1.9.4.0.
const [a, b, c] = version.split('.').map(Number), number = `${a + 1}.${b}.${c}.0`;
const values = { ...id, name: id.name || 'Snibbits.LimelightTest', publisher: id.publisher || 'CN=Limelight-Test', version: number, description }, xml = (s) => String(s).replace(/[&<>"]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[k]);
const manifest = fs.readFileSync(path.join(here, 'AppxManifest.xml'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!values[k]) throw new Error('Missing: ' + k); return xml(values[k]); });
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(src, out, { recursive: true }); fs.cpSync(path.join(here, 'Assets'), path.join(out, 'Assets'), { recursive: true }); fs.writeFileSync(path.join(out, 'AppxManifest.xml'), manifest);
console.log(out, number);
const kits = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin', sdk = fs.existsSync(kits) && fs.readdirSync(kits).filter((d) => /^10\./.test(d) && fs.existsSync(path.join(kits, d, 'x64', 'makeappx.exe'))).sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).pop();
if (!sdk) console.log('No Windows SDK here, so there is no .msix file.');
else {
  const tool = (name, ...args) => execFileSync(path.join(kits, sdk, 'x64', name), args, { stdio: ['ignore', 'ignore', 'inherit'] });
  // The list of picture sizes, so that Windows picks the sharp ones.
  const pick = path.join(dist, 'store-pictures'); fs.rmSync(pick, { recursive: true, force: true }); fs.cpSync(path.join(here, 'Assets'), path.join(pick, 'Assets'), { recursive: true }); fs.writeFileSync(path.join(pick, 'AppxManifest.xml'), manifest);
  const config = path.join(dist, 'store-pictures.xml'); tool('makepri.exe', 'createconfig', '/cf', config, '/dq', 'en-US', '/pv', '10.0.0', '/o'); fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace(/<packaging>[\s\S]*?<\/packaging>/, ''));   // one file, not one for each size
  tool('makepri.exe', 'new', '/pr', pick, '/cf', config, '/mn', path.join(pick, 'AppxManifest.xml'), '/of', path.join(out, 'resources.pri'), '/o'); fs.rmSync(pick, { recursive: true }); fs.rmSync(config);
  const file = path.join(dist, `Limelight-${number}${ready ? '' : '-test'}.msix`); execFileSync(path.join(kits, sdk, 'x64', 'makeappx.exe'), ['pack', '/d', out, '/p', file, '/o'], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(file, Math.round(fs.statSync(file).size / 1048576) + ' MB'); if (!ready) console.log('This one checks the packaging only. The Store needs the identity in tools/store/identity.json.');
}
