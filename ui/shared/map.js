// The real map behind the Route style. Map pieces come through the app (app://limelight/tiles/…), which keeps them on this PC.
const N = (stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops.flat()], CLASS = (...c) => ['match', ['get', 'class'], c, true, false];
function look(accent) {
  const road = (id, classes, color, stops, min = 0) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', minzoom: min, filter: ['all', CLASS(...classes), ['!=', ['get', 'brunnel'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': N(stops) } });
  return { version: 8, sources: { m: { type: 'vector', tiles: ['app://limelight/tiles/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } }, light: { anchor: 'viewport', color: '#ffffff', intensity: 0.35, position: [1.3, 210, 40] }, layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#1d232c' } },
    { id: 'green', type: 'fill', source: 'm', 'source-layer': 'landcover', filter: CLASS('wood', 'grass', 'forest'), paint: { 'fill-color': '#22352c' } }, { id: 'park', type: 'fill', source: 'm', 'source-layer': 'park', paint: { 'fill-color': '#243a2f' } }, { id: 'pitch', type: 'fill', source: 'm', 'source-layer': 'landuse', filter: CLASS('cemetery', 'pitch', 'stadium', 'playground'), paint: { 'fill-color': '#25382f' } },
    { id: 'water', type: 'fill', source: 'm', 'source-layer': 'water', paint: { 'fill-color': '#23405a' } },
    road('small', ['minor', 'service', 'track', 'pedestrian'], '#39424f', [[12, 0.4], [15, 3], [17, 11]], 12), road('rail', ['rail', 'transit'], '#566070', [[12, 0.5], [16, 2]], 11), road('mid', ['secondary', 'tertiary'], '#4a5563', [[9, 0.4], [14, 3], [17, 16]], 9), road('big', ['primary', 'trunk'], '#667284', [[6, 0.5], [13, 3], [17, 20]], 5), road('fast', ['motorway'], accent, [[4, 0.6], [10, 1.6], [14, 4], [17, 18]]),
    { id: 'houses', type: 'fill-extrusion', source: 'm', 'source-layer': 'building', minzoom: 13, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, '#2e3744', 40, '#3d4858', 160, '#5b6a80'], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.2, ['coalesce', ['get', 'render_height'], 5]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.92 } },
  ] };
}
/** One per window. It is kept between songs, because starting a map takes a moment. */
class PlaceMap {
  constructor() { this.el = document.createElement('div'); this.el.className = 'realmap'; this.el.innerHTML = '<div class="mapview"></div><div class="mapfrom">OpenFreeMap © OpenMapTiles Data from OpenStreetMap</div>'; this.place = null; this.ready = false; this.accent = ''; }
  async open() {
    if (this.opening) return; this.opening = true;
    try { const m = await import('../vendor/maplibre-gl.js'); m.setWorkerUrl(new URL('../vendor/maplibre-gl-worker.js', import.meta.url).href); this.map = new m.Map({ container: this.el.firstChild, style: look(this.accent), interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: Math.min(1.5, devicePixelRatio || 1), center: [this.place.lon, this.place.lat], zoom: this.place.zoom, maxPitch: 70 }); this.map.on('error', (e) => { this.failed = true; this.trouble = String(e?.error?.message || e); }); this.map.on('sourcedata', (e) => { if (e.tile && e.tile.state === 'loaded') this.got = true; }); }
    catch (e) { this.trouble = String(e.message || e); console.error('map unavailable: ' + this.trouble); }
  }
  /** Aim at a place. since: seconds since it was sung (negative while getting ready). */
  aim(place, since, accent) {
    if (this.place !== place) { this.place = place; this.ready = this.failed = this.got = false; this.trouble = ''; this.aimed = performance.now(); } if (accent && accent !== this.accent) { this.accent = accent; if (this.map?.isStyleLoaded()) this.map.setPaintProperty('fast', 'line-color', accent); }
    this.open(); if (!this.map) return; const s = Math.max(0, since), near = place.zoom > 11;
    if (this.last !== place.name + s) { this.last = place.name + s; this.map.jumpTo({ center: [place.lon, place.lat], zoom: place.zoom - (near ? 1.5 : 0.8) * Math.exp(-s / 1.8), pitch: near ? 58 - 22 * Math.exp(-s / 2.4) : 18, bearing: near ? -24 + s * 1.7 : 0 }); }
    // Shown only once its pieces are in. Without a connection the made-up town simply stays.
    if (!this.ready && performance.now() - this.aimed > 500 && this.map.isStyleLoaded() && this.map.areTilesLoaded() && !(this.failed && !this.got)) this.ready = true;
  }
  fit(x, y, w, h, r) { const k = [x, y, w, h, r].map(Math.round).join(); if (k === this.box) return; this.box = k; Object.assign(this.el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: r + 'px' }); this.map?.resize(); }
}
let one = null; export const placeMap = () => (one ??= new PlaceMap());
