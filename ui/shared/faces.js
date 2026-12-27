// Every font Limelight can write in. `k` evens out their sizes, `caps` ones are always in capitals, and `skin` ones come with a finish.
export const FONTS = {
  bricolage: { name: 'Bricolage', css: "'Bricolage','World LL','Nirmala UI','Segoe UI',sans-serif" },
  urban: { name: 'Dusk caps', css: "'Urban LL','World LL','Nirmala UI','Segoe UI',sans-serif", caps: true, k: 0.92 },
  narrow: { name: 'Narrow', css: "'Board LL','World LL','Nirmala UI','Segoe UI',sans-serif", k: 1.2 },
  heavy: { name: 'Heavy', css: "'Press LL','World LL','Nirmala UI','Segoe UI',sans-serif" },
  outfit: { name: 'Outfit', css: "'Outfit LL','World LL','Nirmala UI','Segoe UI',sans-serif" },
  unbounded: { name: 'Unbounded', css: "'Unbounded LL','World LL','Nirmala UI','Segoe UI',sans-serif", k: 0.78 },
  fredoka: { name: 'Fredoka', css: "'Fredoka LL','World LL','Nirmala UI','Segoe UI',sans-serif" },
  film: { name: 'Film serif', css: "'Film LL','World LL','Nirmala UI',Georgia,serif", k: 1.14, own: { text: '#fff3cf', accent: '#ffd977' } },
  rave: { name: 'Rave', css: "'Rave LL','World LL','Nirmala UI',Georgia,serif", caps: true, k: 1.22, skin: 'fringe' },
  fraunces: { name: 'Fraunces', css: "'Fraunces LL','World LL','Nirmala UI',Georgia,serif" },
  playfair: { name: 'Playfair', css: "'Playfair LL','World LL','Nirmala UI',Georgia,serif" },
  marker: { name: 'Marker', css: "'Marker LL','World LL','Nirmala UI','Segoe Print',cursive", k: 1.3 },
  script: { name: 'Script', css: "'Script LL','World LL','Nirmala UI','Segoe Script',cursive", k: 1.12 },
  mono: { name: 'JetBrains Mono', css: "'JetBrains LL','World LL',Consolas,'Nirmala UI',monospace", k: 0.88 },
  board: { name: 'LED board', css: "'Board LL','World LL','Nirmala UI','Segoe UI',sans-serif", k: 1.24, skin: 'led', own: { text: '#ff5a14', accent: '#ffad4d' } },
  ink: { name: 'Ink bleed', css: "'Ink LL','World LL','Nirmala UI','Segoe UI',sans-serif", k: 0.84, skin: 'soak', own: { text: '#ffd9d2', accent: '#ff2f28' } },
  press: { name: 'Worn print', css: "'Press LL','World LL','Nirmala UI','Segoe UI',sans-serif", skin: 'worn', own: { text: '#ffffff', accent: '#6d83ff' } },
  system: { name: 'Windows default', css: "'Segoe UI Variable Display','World LL','Segoe UI','Nirmala UI',sans-serif" },
};
const STANDIN = { hand: { css: "'Hand LL','World LL',sans-serif", k: 1.05 }, brush: { css: "'Brush LL','World LL',cursive", k: 1 } }, VIET = { rave: 'playfair', film: 'fraunces', urban: 'bricolage', outfit: 'bricolage', marker: 'bricolage', script: 'bricolage', narrow: 'heavy', board: 'press', ink: 'press' };
/** The font for a song. If a font lacks some of its letters, a close relative writes the whole song, so no word is a mix of two. */
export function faceFor(font, text = '') {
  const f = FONTS[font] || FONTS.bricolage; if (/[\u01a0\u01a1\u01af\u01b0\u1ea0-\u1ef9]/.test(text) && VIET[font]) return { ...FONTS[VIET[font]], caps: f.caps, skin: f.skin, own: f.own };
  if ((font === 'marker' || font === 'script') && /[\u0100-\u024f]/.test(text)) return { ...f, ...STANDIN[font === 'marker' ? 'hand' : 'brush'] }; return f;
}
export const FAMILIES = ['Bricolage', 'Fraunces LL', 'Unbounded LL', 'Fredoka LL', 'Playfair LL', 'Outfit LL', 'JetBrains LL', 'Board LL', 'Ink LL', 'Press LL', 'Rave LL', 'Urban LL', 'Film LL', 'Marker LL', 'Script LL'];
/** Styles that draw on a canvas can only use a font that is already there. */
export const loadFonts = () => Promise.all(FAMILIES.map((f) => document.fonts.load(`700 20px '${f}'`).catch(() => {})));
/** Fonts for other scripts are only read when a song needs them. True if something new was read, so sizes must be taken again. */
export async function loadFor(font, text) { const f = faceFor(font, text), letters = [...new Set(text)].join(''); let fresh = false; try { fresh = !document.fonts.check(`700 20px ${f.css}`, letters); if (fresh) await document.fonts.load(`700 20px ${f.css}`, letters); } catch { /* the fonts of Windows */ } return fresh; }
/** The colours a font brings along, if it has any. */
export const ownColours = (font) => FONTS[font]?.own || null;
