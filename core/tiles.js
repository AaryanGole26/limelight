'use strict';
// Fetches map pieces from OpenFreeMap (OpenStreetMap data) and keeps them, so a place seen before also works offline.
const fs = require('fs'), path = require('path');
const HOST = 'https://tiles.openfreemap.org';
class Tiles {
  constructor({ dir, fetch, userAgent, log = () => {}, keep = 3000 }) { Object.assign(this, { dir, fetch, userAgent, log, keep }); this.open = new Map(); this.busy = 0; this.line = []; }
  async ask(url) { if (this.busy >= 4) await new Promise((go) => this.line.push(go)); this.busy++; const stop = AbortSignal.timeout(15000); try { return await this.fetch(url, { headers: { 'User-Agent': this.userAgent }, signal: stop }); } finally { this.busy--; this.line.shift()?.(); } }
  /** The current address pattern, which changes when the map data is refreshed. */
  async pattern() {
    if (this.address && Date.now() - this.at < 864e5) return this.address; if (this.asking) return this.asking;
    return (this.asking = (async () => { try { const r = await this.ask(HOST + '/planet'); if (!r.ok) throw new Error('HTTP ' + r.status); const u = (await r.json()).tiles?.[0]; if (!u?.startsWith(HOST + '/')) throw new Error('unexpected address'); this.address = u; this.at = Date.now(); return u; } finally { this.asking = null; } })());
  }
  async get(z, x, y) {
    if (z > 14 || x >= 2 ** z || y >= 2 ** z) return new Response('', { status: 404 });
    const name = `${z}-${x}-${y}.pbf`, file = path.join(this.dir, name), reply = (b) => new Response(b, { headers: { 'Content-Type': 'application/x-protobuf' } });
    let old = null; try { old = fs.readFileSync(file); if (Date.now() - fs.statSync(file).mtimeMs < 60 * 864e5) return reply(old); } catch { /* not kept yet */ }
    try {
      if (!this.open.has(name)) this.open.set(name, (async () => { const r = await this.ask((await this.pattern()).replace('{z}', z).replace('{x}', x).replace('{y}', y)); if (r.status === 404 || r.status === 204) return Buffer.alloc(0); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); })().finally(() => this.open.delete(name)));
      const b = await this.open.get(name); fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(file, b); this.tidy(); return reply(b);
    } catch (e) { if (this.said !== e.message) this.log('map', e.message); this.said = e.message; return old ? reply(old) : new Response('', { status: 503 }); }
  }
  tidy() { if (++this.count % 200 !== 0 && this.count) return; this.count ||= 1; const all = fs.readdirSync(this.dir).map((f) => ({ f, t: fs.statSync(path.join(this.dir, f)).mtimeMs })); if (all.length > this.keep) for (const { f } of all.sort((a, b) => a.t - b.t).slice(0, all.length - this.keep)) fs.rmSync(path.join(this.dir, f), { force: true }); }
}
module.exports = { Tiles };
