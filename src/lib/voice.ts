import { useEffect, useState } from 'preact/hooks';
import { getState } from './store';
import { loadRec, voiceKey } from './recorder';
import { main, wordEl, konusma, kusSus } from './audio';
import linesJson from '../../data/hudhud-lines.json';

// Hüdhüd'ün sabit cümleleri: data/hudhud-lines.json. {ad} = çocuğun adı.
// Hüdhüd'ün TEK sesi vardır: derlemede üretilen hazır ses dosyaları (voice/, ElevenLabs).
// Ebeveyn bir cümleyi kendi sesiyle kaydettiyse o çalar. Telefonun yapay sesi yalnızca ebeveyn
// Ayarlar'da hazır sesi kapattıysa kullanılır; hazır ses varken ASLA yedek olarak devreye girmez
// (dosya gelmezse Hüdhüd o cümlede sadece yazıyı gösterir).
export const LINES = linesJson as Record<keyof typeof linesJson, string>;

export type LineId = keyof typeof linesJson;
export const CORRECT: LineId[] = ['dogru1', 'dogru2', 'dogru3'];

const fill = (t: string) => t.replace(/\{ad\}/g, getState().childName || '');

// ---- Konuşma balonu durumu ----
let bubble = '';
let speaking = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export function useBubble() {
  const [, f] = useState(0);
  useEffect(() => {
    const s = () => f((x) => x + 1);
    subs.add(s);
    s(); // ekran açılırken başlayan konuşmayı kaçırma (ör. açılıştaki selam: gaga oynasın, balon hemen çıksın)
    return () => void subs.delete(s);
  }, []);
  return { bubble, speaking };
}

// ---- Türkçe yapay ses ----
export function trVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('tr'));
}

function tts(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tr-TR';
    const name = getState().settings.voiceName;
    const v = trVoices().find((x) => x.name === name) ?? trVoices()[0];
    if (v) u.voice = v;
    u.rate = 0.95;
    u.pitch = 1.25; // biraz daha ince, kuş sesi gibi
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
    setTimeout(resolve, 12000); // takılırsa bekletme
  });
}

// ---- Hazır ses dosyaları (derlemede ElevenLabs ile üretilir) ----
type Manifest = { name: string; voice?: string; label?: string; files: string[] };
let manifest: Manifest | null = null;
function loadManifest(): Promise<void> {
  return fetch('voice/manifest.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((m) => void (m && (manifest = m)))
    .catch(() => {});
}
let manifestReady = loadManifest();
// Uygulama açılır açılmaz dokunulsa bile hazır ses listesi gelmeden konuşmaya başlama. En çok 8 sn bekle.
const waitManifest = () => {
  if (manifest) return Promise.resolve();
  if (!manifestReady) manifestReady = loadManifest();
  return Promise.race([manifestReady, new Promise<void>((r) => setTimeout(r, 8000))]).then(() => {
    if (!manifest) manifestReady = loadManifest(); // bir dahaki sefere yeniden dene
  });
};

/** Ayarlarda göstermek için: hangi hazır ses yüklü? */
export const voiceInfo = () => (manifest ? `${manifest.label ?? manifest.voice ?? '?'} · ${manifest.files.length} cümle` : 'yüklenmedi');

const norm = (x: string) => x.trim().toLocaleLowerCase('tr');

/** Bu cümlenin hazır ses dosyası (yoksa null). İsimli cümlede ad uyuşmazsa isimsiz sürüm. */
function clipFor(id: string, named: boolean): string | null {
  if (!manifest) return null;
  let f = id;
  if (named && norm(manifest.name) !== norm(getState().childName)) f = `${id}-noname`;
  return manifest.files.includes(f) ? `voice/${f}.mp3` : null;
}

export const letterClipId = (a: string, b: string) =>
  `harf-${a.codePointAt(0)!.toString(16)}-${b.codePointAt(0)!.toString(16)}`;

let customEl: HTMLAudioElement | null = null;
let token = 0;

/** Hüdhüd bir cümle söyler (önce ebeveyn kaydı, yoksa yapay ses). Balon metni ekranda kalır. */
export async function say(id: LineId): Promise<void> {
  const my = ++token;
  await waitManifest();
  if (my !== token) return; // bu arada başka cümle istendi
  return sayRaw(fill(LINES[id]), id, clipFor(id, LINES[id].includes('{ad}')));
}

/** Oyundaki "be mi, te mi?" sorusu. */
export async function sayLetters(text: string, a: string, b: string) {
  const my = ++token;
  await waitManifest();
  if (my !== token) return;
  return sayRaw(text, null, clipFor(letterClipId(a, b), false));
}

/** Kaydedilemeyen, anlık oluşan cümleler için (ör. "be mi, te mi?"). */
export function sayText(text: string) {
  return sayRaw(text, null, null);
}

function playUrl(url: string) {
  customEl = new Audio(url);
  return new Promise<boolean>((r) => {
    customEl!.onended = () => r(true);
    customEl!.onpause = () => r(true);
    customEl!.onerror = () => r(false);
    customEl!.play().catch(() => r(false));
  });
}

let son: { text: string; id: LineId | null; clip: string | null } | null = null; // en son söylenen cümle

async function sayRaw(text: string, id: LineId | null, clip: string | null) {
  const my = ++token;
  son = { text, id, clip };
  quiet();
  main.pause();
  wordEl.pause();
  bubble = text;
  speaking = konusma.on = true;
  kusSus();
  emit();
  try {
    const rec = id ? await loadRec(voiceKey(id)) : undefined;
    // Bu arada kıraat başladıysa Hüdhüd üstüne konuşmasın
    if (my !== token || !main.paused) return;
    if (rec) {
      const url = URL.createObjectURL(rec.blob);
      await playUrl(url);
      URL.revokeObjectURL(url);
    } else if (!getState().settings.readyVoice) {
      await tts(text); // ebeveyn telefonun sesini seçti
    } else if (clip) {
      // Hazır ses: bir kez çalınamazsa (ağ vb.) kısa bir aradan sonra bir daha dene; başka sese geçme
      if (!(await playUrl(clip)) && my === token) {
        await new Promise((r) => setTimeout(r, 400));
        if (my === token && main.paused) await playUrl(clip);
      }
    }
  } finally {
    if (my === token) {
      speaking = konusma.on = false;
      emit();
    }
  }
}

/** Hüdhüd'ü tamamen sustur: çalan cümle de, başlamak üzere olan cümle de iptal (balon metni kalır).
 * Kutlama açılırken kullanılır: önce sevinç sesi, sonra kutlama cümlesi. */
export function hush() {
  token++;
  quiet();
  speaking = konusma.on = false;
  emit();
}

/** Hüdhüd'ü sustur (balon metni kalır). */
export function quiet() {
  customEl?.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Balona dokununca: balonda o an ne yazıyorsa onu söyler (en son söylenen cümle ya da yalnız yazılmış bir cümle).
 * Sesi olmayan yazılarda (ör. "Mikrofon izni gerekiyor") bir şey çalmaz. */
export async function balonuSoyle() {
  if (!bubble) return;
  if (son && son.text === bubble) return sayRaw(son.text, son.id, son.clip);
  const id = (Object.keys(LINES) as LineId[]).find((k) => fill(LINES[k]) === bubble);
  if (id) return say(id);
}

export function setBubble(text: string) {
  bubble = text;
  emit();
}

export const lineText = (id: LineId) => fill(LINES[id]);
