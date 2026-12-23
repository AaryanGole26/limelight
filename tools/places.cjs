// Builds ui/shared/places.js. Needs: npm i all-the-cities an-array-of-english-words (cities: GeoNames, CC BY 4.0).
const fs = require('fs'), path = require('path'), mod = process.argv[2]; const cities = require(path.join(mod, 'all-the-cities')), english = new Set(require(path.join(mod, 'an-array-of-english-words')));
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'.]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
// Names that are also ordinary words or first names, in English or in romanised Hindi and Urdu.
const STOP = new Set('gaya rohini teni nangi yono kano cali medan sofia rosario salem kota korba batam narela kalyan adana depok surat jalna malang sagar pali bari mau aba safi hail bata natal leon victoria madison charlotte jackson lincoln phoenix columbus santiago valencia merida salvador santos sur dera kala jaan tera mera sahiwal rahim karaj samara kazan marina medina mary davao taiz jordan regina jerusalem nice cordoba trujillo guadalupe hamilton wellington george paz maria carolina aurora mira nashik peshawar faisalabad'.split(' ')); for (const k of ['nashik', 'peshawar', 'faisalabad', 'jerusalem', 'medina', 'sahiwal', 'kazan']) STOP.delete(k);
const FINE = new Set('paris london tokyo delhi mumbai berlin madrid barcelona rome milan vienna dublin havana cairo dubai chicago houston dallas boston detroit miami seattle denver atlanta austin memphis nashville sydney melbourne toronto montreal vancouver shanghai seoul osaka bangkok singapore istanbul moscow amsterdam brussels hamburg munich naples venice florence geneva lisbon lahore karachi dhaka calcutta madras kabul tehran baghdad damascus beirut casablanca lagos nairobi canton manila jakarta'.split(' '));
const out = new Map(); const add = (names, lat, lon, z, label) => { for (const n of names.split('|')) { const k = plain(n); if (k && !out.has(k)) out.set(k, [+lat.toFixed(3), +lon.toFixed(3), z, label]); } };
for (const l of fs.readFileSync(path.join(__dirname, 'data', 'places.txt'), 'utf8').split('\n')) { const m = l.match(/^(.+?);\s*(-?[\d.]+),\s*(-?[\d.]+);\s*([\d.]+);\s*(.+)$/); if (m) add(m[1], +m[2], +m[3], +m[4], m[5].trim()); else if (l.trim() && !l.startsWith('#')) throw new Error('bad line: ' + l); }
const own = out.size, region = new Intl.DisplayNames(['en'], { type: 'region' });
for (const c of cities.filter((c) => c.population >= (['IN', 'PK', 'US', 'GB'].includes(c.country) ? 400000 : 1000000)).sort((a, b) => b.population - a.population)) { const k = plain(c.name); if (k.length < 4 || STOP.has(k) || (!k.includes(' ') && english.has(k) && !FINE.has(k))) continue; const [lon, lat] = c.loc.coordinates; add(k, lat, lon, 12.6, `${c.name}, ${region.of(c.country)}`); }
// Real places whose names are also words ("milan" is a meeting, "bali" an earring), so they must be written like a name.
const CAREFUL = new Set('milan milano bali kashi rio roma camden vienna venice kingston madina soho frisco korea waterloo multan'.split(' '));
const body = [...out].map(([k, v]) => `${CAREFUL.has(k) ? '?' : ''}${k}:${v[0]},${v[1]},${v[2]}:${v[3]}`).join('\n');
fs.writeFileSync(path.join(__dirname, '..', 'ui', 'shared', 'places.js'), `// Made by tools/places.cjs. City positions: GeoNames, CC BY 4.0.\nconst RAW = ${JSON.stringify(body)};
let index = null; const load = () => { index = new Map(); for (const l of RAW.split('\\n')) { const [k0, p, label] = l.split(':'), k = k0.replace('?', ''), [lat, lon, zoom] = p.split(',').map(Number); index.set(k, { name: k, lat, lon, zoom, label, careful: k0[0] === '?' }); } };
export const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').normalize('NFC').replace(/[’']s$/, '').replace(/[’'.]/g, '').replace(/[^\\p{L}\\p{M}\\p{N}]+/gu, ' ').trim();
/** Places named in a list of words → [{ at, count, place }], longest names first. */
export function findPlaces(words) {
  if (!index) load(); const keys = words.map(plain), out = [];
  for (let i = 0; i < keys.length; i++) for (let n = Math.min(4, keys.length - i); n > 0; n--) { const hit = index.get(keys.slice(i, i + n).join(' ')); if (hit && !(hit.careful && (i === 0 || !/^\\p{Lu}/u.test(words[i]) || words.every((w) => /^\\P{Ll}/u.test(w))))) { out.push({ at: i, count: n, place: hit }); i += n - 1; break; } }
  return out;
}
`); console.log(own, 'own,', out.size, 'in all'); if (process.argv[3]) console.log([...out.keys()].slice(own).join(', '));
