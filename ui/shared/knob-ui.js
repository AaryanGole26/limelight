// The sliders and choices of the cover look in use. The main window and the full-screen player share them.
import { KNOBS, LOOK_INFO, knobValues } from './knobs.js';
const make = (tag, props = {}, ...kids) => { const { role, ...rest } = props, e = Object.assign(document.createElement(tag), rest); if (role) e.setAttribute('role', role); e.append(...kids.filter(Boolean)); return e; };
export function knobPanel(s, set, { title = true } = {}) {
  const el = make('div', { className: 'knobs' }); let look = '', parts = [], holding = false;
  const put = (name, v) => { const all = s.settings.knobs || {}; set({ knobs: { ...all, [look]: { ...all[look], [name]: v } } }); };
  function build() {
    look = s.settings.coverLook; parts = []; el.replaceChildren(); const list = KNOBS[look] || []; if (title && list.length) el.append(make('b', { className: 'kt', textContent: LOOK_INFO[look][0] }));
    for (const [name, label, , a, b, step] of list) {
      if (Array.isArray(a)) { const chips = make('div', { className: 'chips', role: 'radiogroup' }); chips.setAttribute('aria-label', label); const all = a.map((t, i) => { const c = make('button', { textContent: t, role: 'radio', onclick: () => { put(name, i); sync(); } }); chips.append(c); return c; }); parts.push((v) => all.forEach((c, i) => c.setAttribute('aria-checked', i === v))); el.append(make('div', { className: 'kr2' }, make('span', { textContent: label }), chips)); }
      else { const i = make('input', { type: 'range', min: a, max: b, step }), out = make('output'); i.setAttribute('aria-label', label); const show = (v) => { i.style.setProperty('--v', ((v - a) / (b - a)) * 100 + '%'); out.textContent = Math.round(v); }; i.oninput = () => { holding = true; show(+i.value); put(name, +i.value); }; i.onchange = () => { holding = false; }; parts.push((v) => { if (!holding) i.value = v; show(holding ? +i.value : v); }); el.append(make('label', { className: 'kr1' }, make('span', { textContent: label }), i, out)); }
    }
    if (list.length) el.append(make('button', { className: 'kreset', textContent: 'Reset these', onclick: () => { const all = { ...s.settings.knobs }; delete all[look]; set({ knobs: all }); sync(); } }));
  }
  function sync(fresh) { if (fresh || look !== s.settings.coverLook) build(); const v = knobValues(look, s.settings.knobs); parts.forEach((f, i) => f(v[i])); }
  sync(true); return { el, sync, get any() { return !!KNOBS[s.settings.coverLook]; } };
}
