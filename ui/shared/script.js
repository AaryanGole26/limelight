// Which writing system a lyric uses, and what that asks of the styles: its direction, how tall it is, and where it may be cut.
const KINDS = [
  ['deva', 'hi', /[\u0900-\u097f]/gu], ['beng', 'bn', /[\u0980-\u09ff]/gu], ['guru', 'pa', /[\u0a00-\u0a7f]/gu], ['gujr', 'gu', /[\u0a80-\u0aff]/gu], ['orya', 'or', /[\u0b00-\u0b7f]/gu], ['taml', 'ta', /[\u0b80-\u0bff]/gu], ['telu', 'te', /[\u0c00-\u0c7f]/gu], ['knda', 'kn', /[\u0c80-\u0cff]/gu], ['mlym', 'ml', /[\u0d00-\u0d7f]/gu], ['sinh', 'si', /[\u0d80-\u0dff]/gu],
  ['arab', 'ar', /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/gu], ['hebr', 'he', /[\u0590-\u05ff\ufb1d-\ufb4f]/gu], ['thai', 'th', /[\u0e00-\u0e7f]/gu], ['laoo', 'lo', /[\u0e80-\u0eff]/gu], ['mymr', 'my', /[\u1000-\u109f]/gu], ['khmr', 'km', /[\u1780-\u17ff]/gu], ['tibt', 'bo', /[\u0f00-\u0fff]/gu], ['ethi', 'am', /[\u1200-\u137f]/gu],
  ['kana', 'ja', /[\u3040-\u30ff]/gu], ['hang', 'ko', /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/gu], ['hani', 'zh-Hans', /[\u3400-\u9fff\uf900-\ufaff]/gu], ['cyrl', 'ru', /[\u0400-\u052f]/gu], ['grek', 'el', /[\u0370-\u03ff]/gu], ['viet', 'vi', /[ăđơư\u1ea0-\u1ef9]/giu], ['latn', '', /[a-z\u00c0-\u024f]/giu]];
const TALL = new Set('deva beng guru gujr orya taml telu knda mlym sinh arab thai laoo mymr khmr tibt'.split(' ')), JOINED = /[\u0600-\u06ff\u0700-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/, RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u, LTR = /[\p{L}]/u;
const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' }), split = (s) => [...seg.segment(s)].map((x) => x.segment);
/** The parts of a word that may move on their own. Arabic letters are joined up, so such a word stays whole. */
export const chars = (s) => (JOINED.test(s) ? [s] : split(s));
/** How long a word looks, in letters. East Asian characters are about twice as wide. */
export const count = (s) => split(s).reduce((n, c) => n + (/[\u1100-\u11ff\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff01-\uff60]/.test(c) ? 1.8 : 1), 0);
/** Whether a line runs from right to left: its first letter decides, as in any text. */
export function rightward(text) { for (const c of text) { if (RTL.test(c)) return true; if (LTR.test(c)) return false; } return false; }
/** The writing system most of these lines use. */
export function scriptOf(lines) {
  const text = lines.map((l) => l.text || l.words.map((w) => w.text).join(' ')).join('\n').slice(0, 20000), n = Object.fromEntries(KINDS.map(([k, , r]) => [k, (text.match(r) || []).length])); if (n.viet > 6 && n.viet > n.latn * 0.05) n.viet += n.latn; else n.viet = 0;
  // Japanese is written with Chinese characters too, so a few kana settle it.
  if (n.kana && n.kana > n.hani * 0.08) { n.kana += n.hani; n.hani = 0; } let best = 'latn', most = n.latn * 0.34; for (const [k] of KINDS) if (k !== 'latn' && n[k] > most) { best = k; most = n[k]; } if (best === 'arab' && /[ٹڈڑںےہ]/.test(text)) return { id: 'arab', lang: 'ur', tall: true, some: KINDS.some(([k]) => TALL.has(k) && n[k]) };
  let lang = KINDS.find(([k]) => k === best)[1]; if (best === 'hani' && /[們這說個愛會時來對沒還讓過後見麼裡給夢歲聽誰靜國開關長東為從頭間風飛遠聲點淚單傷現進應該樣學與臺灣邊滿離憶難雲燈轉發題]/.test(text)) lang = 'zh-Hant'; return { id: best, lang, tall: TALL.has(best), some: KINDS.some(([k]) => TALL.has(k) && n[k] > 0) };
}
