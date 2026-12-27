const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'); const { parseLRC } = require('../core/lyrics');
const words = (t) => parseLRC(`[00:01.00]${t}\n[00:09.00]next`).lines[0].words, joined = (w) => w.map((x) => x.text + (x.glue ? '' : ' ')).join('').trim(), line = (t) => ({ text: t, words: t.split(' ').map((text) => ({ text })) });
test('scripts without spaces are cut into words, and read the same when put back together', () => {
  for (const t of ['君の名前を呼ぶ声が聞こえる 夜空に', '我們在月光下慢慢跳舞', 'ฉันรักเธอมากกว่าใครในโลก', '너를 사랑해 오늘 밤에', 'तेरी यादों में खोया', 'تیری یادوں میں کھویا', '君がいる forever and ever']) assert.equal(joined(words(t)), t);
  assert.ok(words('ฉันรักเธอมากกว่าใครในโลก').length > 4); assert.ok(words('我們在月光下慢慢跳舞').length > 3);
});
test('word times keep the spaces of the text, and only those', () => {
  const p = (t) => joined(parseLRC(`[00:01.00]${t}`).lines[0].words); assert.equal(p('<00:01.00>君<00:01.20>の<00:01.40>声'), '君の声'); assert.equal(p('<00:01.00>hello <00:01.20>world'), 'hello world'); assert.equal(p('<00:01.00>hel<00:01.10>lo <00:01.20>world'), 'hello world'); assert.equal(p('<00:01.00>hello<00:01.20>world'), 'hello world');
});
test('the writing system is recognised', async () => {
  const { scriptOf, rightward, chars, count } = await import('../ui/shared/script.js'), of = (...t) => scriptOf(t.map(line));
  for (const [t, id, lang] of [['दिल कहता है', 'deva', 'hi'], ['உன்னை நினைத்து', 'taml', 'ta'], ['تیری یادوں میں کھویا ہے', 'arab', 'ur'], ['أنا أحبك', 'arab', 'ar'], ['הלב שלי', 'hebr', 'he'], ['君の名前を', 'kana', 'ja'], ['城市安靜得像一句悄悄話', 'hani', 'zh-Hant'], ['我的心正跑回家', 'hani', 'zh-Hans'], ['너를 사랑해', 'hang', 'ko'], ['ฉันรักเธอ', 'thai', 'th'], ['Город шепчет', 'cyrl', 'ru'], ['Thành phố thì thầm tên em trong đêm, mỗi vì sao một điệu nhảy', 'viet', 'vi'], ['hello there', 'latn', '']]) { const s = of(t); assert.equal(s.id, id, t); assert.equal(s.lang, lang, t); }
  assert.equal(rightward('حبيبي come to Dubai'), true); assert.equal(rightward('come حبيبي'), false); assert.equal(rightward('"שלום"'), true); assert.deepEqual(chars('یادوں'), ['یادوں']); assert.equal(chars('क्या').join(''), 'क्या'); assert.ok(count('月光') > 3); assert.equal(count('یادوں') > 3, true); assert.equal(of('hello there my friend', 'दिल').tall, false); assert.equal(of('hello there my friend', 'दिल').some, true);
});
test('every font file for other scripts is there, and one font never states two weight ranges', () => {
  const css = ['fonts.css', 'world.css'].map((f) => fs.readFileSync(path.join(__dirname, '../ui/shared', f), 'utf8')).join('\n'), w = {}; for (const [, name, file, range] of css.matchAll(/font-family:'([^']+)';src:url\('..\/..\/([^']+)'\).*?font-weight:([^;]+);/g)) { assert.ok(fs.existsSync(path.join(__dirname, '..', file)), file); w[name] ??= range; assert.equal(range, w[name], `${name}: Chromium would drop some letters`); } assert.ok(w['World LL']);
});
test('a font that lacks letters hands the whole song to a relative', async () => { const { faceFor } = await import('../ui/shared/faces.js'); assert.match(faceFor('rave', 'nhảy').css, /Playfair/); assert.match(faceFor('marker', 'słyszę').css, /Hand LL/); assert.match(faceFor('marker', 'hear').css, /Marker/); assert.match(faceFor('nothing', '').css, /Bricolage/); });
