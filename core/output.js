'use strict';
// The volume and the sound output of the PC, for the side controls. It only looks while those can be seen.
const DEVICE = /^\{[0-9a-f.]{3,40}\}\.\{[0-9a-f-]{36}\}$/i, KINDS = ['speaker', 'headphones', 'earbuds', 'bluetooth', 'screen'];
const DEMO = { ok: true, volume: 0.62, muted: false, list: [{ id: 'a', name: 'Speakers', kind: 'speaker', on: false }, { id: 'b', name: 'Earbuds', kind: 'earbuds', on: true }, { id: 'c', name: 'Living room TV', kind: 'screen', on: false }] };
/** "Headphones (Aaryan's Buds)" → "Aaryan's Buds". Speakers and screens keep what stands before the maker's name. */
function short(name, kind) { const m = /^([^(]+?)\s*\((.+)\)$/.exec(name); if (!m) return name; return kind === 'speaker' || kind === 'screen' ? m[1] : m[2]; }
class Output {
  constructor({ remote, tell = () => {}, log = () => {}, demo = false, later = setTimeout }) { Object.assign(this, { remote, tell, log, demo, later }); this.state = demo ? structuredClone(DEMO) : { ok: false, volume: 0, muted: false, list: [] }; this.on = false; this.bad = 0; this.round = 0; this.next = null; }
  /** Whether anything on screen shows the volume right now. */
  need(on) { if (this.on === on || this.demo) return; this.on = on; this.round++; if (on) { this.bad = 0; this.look(this.round); } else { const r = this.round; this.later(() => { if (this.round === r) this.remote.stop?.(); }, 120000); } }
  async look(round) {
    if (round !== this.round || !this.on) return; const at = this.changed, a = await this.remote.ask('state'); if (round !== this.round) return;
    if (a.startsWith('ok\t')) { this.bad = 0; try { if (at === this.changed && !this.busy) this.take(JSON.parse(a.slice(3))); } catch (e) { this.log('output', e.message); } }
    else { if (!this.bad++) this.log('output', a); if (this.bad === 2) this.show({ ok: false }); }   // one miss is nothing
    this.later(() => this.look(round), this.bad ? Math.min(60000, 1500 * 2 ** this.bad) : 1500);
  }
  take(d) { const list = (Array.isArray(d.list) ? d.list : []).map((x) => { const kind = KINDS.includes(x.kind) ? x.kind : 'speaker'; return { id: String(x.id), name: short(String(x.name), kind).slice(0, 60), kind, on: !!x.on }; }); this.show({ ok: true, volume: Math.min(1, Math.max(0, +d.volume || 0)), muted: !!d.muted, list }); }
  show(patch) { const now = { ...this.state, ...patch }, k = JSON.stringify(now); if (k === JSON.stringify(this.state)) return; this.state = now; this.tell(now); }
  /** Dragging sends many values. Only the newest waits while one is under way. */
  async volume(v) {
    if (!Number.isFinite(v)) return; v = Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000; this.changed = (this.changed || 0) + 1; this.show({ volume: v, muted: v > 0 ? false : this.state.muted }); if (this.demo) return; this.next = v; if (this.busy) return; this.busy = true;
    try { while (this.next != null) { const n = this.next; this.next = null; await this.remote.send('volume\t' + n); } } finally { this.busy = false; this.changed++; }
  }
  mute(on) { this.changed = (this.changed || 0) + 1; this.show({ muted: !!on }); return this.demo ? true : this.remote.send('mute\t' + (on ? 1 : 0)); }
  async use(id) {
    if (!this.state.list.some((d) => d.id === id) || (!this.demo && !DEVICE.test(id))) return false; const was = this.state.list; this.changed = (this.changed || 0) + 1; this.show({ list: was.map((d) => ({ ...d, on: d.id === id })) });
    if (this.demo) return true; const ok = await this.remote.send('use\t' + id); this.changed++; if (!ok) this.show({ list: was }); return ok;
  }
}
module.exports = { Output, short };
