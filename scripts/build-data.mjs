// data/mushaf-tr.txt + data/timing-husary-muallim.json -> src/data/quran.json
// Kelime sayılarını Tanzil referansıyla ve zamanlamayla karşılaştırır; uyuşmazlıkta durur.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const parse = (txt) => {
  const m = new Map();
  for (const line of txt.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [s, a, text] = line.split('|');
    m.set(`${s}:${a}`, text.trim());
  }
  return m;
};

const tr = parse(read('data/mushaf-tr.txt'));
const ref = parse(read('data/tanzil-uthmani-ref.txt'));
const timing = JSON.parse(read('data/timing-husary-muallim.json')).ayahs;

const SHADDA = 'ّ';
const SUKUN = 'ْ';
const pad3 = (n) => String(n).padStart(3, '0');

function words(text, s, a, timKey) {
  const ws = text.replace(/~/g, 'ٖ').split(' ');
  const tim = timKey ? timing[timKey] : null;
  if (tim && tim.length !== ws.length) throw new Error(`zamanlama uyuşmazlığı ${timKey}`);
  return ws.map((t, i) => ({
    t,
    wbw: `${pad3(s)}_${pad3(a)}_${pad3(i + 1)}`,
    tm: tim ? tim[i] : null,
    sh: t.includes(SHADDA),
    sk: t.includes(SUKUN),
  }));
}

function ayah(s, a) {
  const key = `${s}:${a}`;
  const text = tr.get(key);
  if (!text) throw new Error(`eksik ayet ${key}`);
  const r = ref.get(key);
  if (r.split(' ').length !== text.split(' ').length) throw new Error(`kelime sayısı uyuşmazlığı ${key}`);
  return { type: 'ayah', key, s, a, audio: `${pad3(s)}${pad3(a)}`, words: words(text, s, a, key) };
}

const range = (s, from, to) => Array.from({ length: to - from + 1 }, (_, i) => ayah(s, from + i));

const besmele = {
  type: 'besmele',
  key: 'besmele',
  s: 1,
  a: 1,
  audio: '001001',
  words: words(tr.get('BESMELE:0'), 1, 1, '1:1'),
};

// Her durak küçük bir parça: Fatiha ve Elif Lâm Mîm tek durak; diğer mushaf sayfaları
// kelime sayısına göre dengeli 4 (olmazsa 3) parçaya bölünür. Ayet asla bölünmez.
// mp = mushaf sayfası, part/parts = o sayfanın kaçıncı parçası
const stops = [
  { title: 'Fâtiha', mp: 1, part: 1, parts: 1, items: [{ type: 'sura', name: 'سُورَةُ الْفَاتِحَةِ' }, ...range(1, 1, 7)] },
  { title: 'Bakara 1-5', mp: 2, part: 1, parts: 1, items: [{ type: 'sura', name: 'سُورَةُ الْبَقَرَةِ' }, besmele, ...range(2, 1, 5)] },
  // Mushaf sayfa 3: Bakara 6-16
  { title: 'Bakara 6-8', mp: 3, part: 1, parts: 4, items: range(2, 6, 8) },
  { title: 'Bakara 9-11', mp: 3, part: 2, parts: 4, items: range(2, 9, 11) },
  { title: 'Bakara 12-13', mp: 3, part: 3, parts: 4, items: range(2, 12, 13) },
  { title: 'Bakara 14-16', mp: 3, part: 4, parts: 4, items: range(2, 14, 16) },
  // Mushaf sayfa 4: Bakara 17-24
  { title: 'Bakara 17-19', mp: 4, part: 1, parts: 4, items: range(2, 17, 19) },
  { title: 'Bakara 20', mp: 4, part: 2, parts: 4, items: range(2, 20, 20) },
  { title: 'Bakara 21-22', mp: 4, part: 3, parts: 4, items: range(2, 21, 22) },
  { title: 'Bakara 23-24', mp: 4, part: 4, parts: 4, items: range(2, 23, 24) },
  // Mushaf sayfa 5: Bakara 25-29 (8 Aralık 2026; metin scripts/turk-imla.py ile Tanzil'den çevrildi)
  { title: 'Bakara 25', mp: 5, part: 1, parts: 4, items: range(2, 25, 25) },
  { title: 'Bakara 26', mp: 5, part: 2, parts: 4, items: range(2, 26, 26) },
  { title: 'Bakara 27', mp: 5, part: 3, parts: 4, items: range(2, 27, 27) },
  { title: 'Bakara 28-29', mp: 5, part: 4, parts: 4, items: range(2, 28, 29) },
  // Mushaf sayfa 6: Bakara 30-37
  { title: 'Bakara 30-31', mp: 6, part: 1, parts: 4, items: range(2, 30, 31) },
  { title: 'Bakara 32-33', mp: 6, part: 2, parts: 4, items: range(2, 32, 33) },
  { title: 'Bakara 34-35', mp: 6, part: 3, parts: 4, items: range(2, 34, 35) },
  { title: 'Bakara 36-37', mp: 6, part: 4, parts: 4, items: range(2, 36, 37) },
];
const pages = stops.map((st, i) => ({ no: i + 1, ...st }));
for (const p of pages)
  console.log(`  ${p.no}. ${p.title}: ${p.items.filter((i) => i.words).reduce((x, i) => x + i.words.length, 0)} kelime`);

mkdirSync(new URL('src/data/', root), { recursive: true });
writeFileSync(new URL('src/data/quran.json', root), JSON.stringify({ pages }));
const n = pages.flatMap((p) => p.items.filter((i) => i.words)).reduce((x, i) => x + i.words.length, 0);
console.log(`quran.json yazıldı: ${pages.length} durak, ${n} kelime`);
