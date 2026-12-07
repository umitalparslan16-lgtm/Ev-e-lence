import { getState } from './store';
import { Recorder, blobCaliyor } from './recorder';
import otusUrl from '../assets/ses/hudhud-otus.mp3';
import neseliUrl from '../assets/ses/hudhud-neseli.mp3';
import kanatUrl from '../assets/ses/kanat.mp3';
import miyavUrl from '../assets/ses/miyav.mp3';
import mirrUrl from '../assets/ses/mirr.mp3';
import suUrl from '../assets/ses/su.mp3';
import sicramaUrl from '../assets/ses/sicrama.mp3';
import kayUrl from '../assets/ses/kay.mp3';
import boingUrl from '../assets/ses/boing.mp3';
import toplarUrl from '../assets/ses/toplar.mp3';

// Ses çalma: önce uygulamaya gömülü dosya, yoksa internetteki kaynak.
export type AudioKind = 'husary' | 'minshawy' | 'wbw';

const REMOTE: Record<AudioKind, string> = {
  husary: 'https://everyayah.com/data/Husary_Muallim_128kbps/',
  minshawy: 'https://everyayah.com/data/Minshawy_Teacher_128kbps/',
  wbw: 'https://audio.qurancdn.com/wbw/',
};

export const audioUrls = (kind: AudioKind, file: string) => [
  `audio/${kind}/${file}.mp3`,
  `${REMOTE[kind]}${file}.mp3`,
];

/** Kaynak listesini sırayla dener; biri yüklenince çalmaya başlar. */
export function setSources(el: HTMLAudioElement, urls: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    let i = 0;
    const tryNext = () => {
      if (i >= urls.length) {
        cleanup();
        reject(new Error('ses yüklenemedi'));
        return;
      }
      el.src = urls[i++];
      el.load();
    };
    const ok = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      el.removeEventListener('canplay', ok);
      el.removeEventListener('error', tryNext);
    };
    el.addEventListener('canplay', ok);
    el.addEventListener('error', tryNext);
    tryNext();
  });
}

// Uygulama genelinde iki çalar: ayet/sayfa sesi ve tek kelime sesi.
export const main = new Audio();
export const wordEl = new Audio();
main.preload = 'auto';

/** Kıraat ya da kelime sesi en son ne zaman çalıyordu (Date.now). Mola önerisi kıraati yarıda kesmesin diye. */
export let kiraatAn = 0;
for (const el of [main, wordEl]) for (const ev of ['playing', 'timeupdate']) el.addEventListener(ev, () => (kiraatAn = Date.now()));

/** Bir dosyayı baştan sona çalar; bitince ya da durdurulunca çözülür (true = sonuna kadar çaldı). */
export function playThrough(el: HTMLAudioElement, urls: string[], rate = 1): Promise<boolean> {
  efektSus();
  return new Promise(async (resolve) => {
    let done = false;
    const finish = (full: boolean) => {
      if (done) return;
      done = true;
      el.removeEventListener('ended', onEnd);
      el.removeEventListener('pause', onPause);
      resolve(full);
    };
    const onEnd = () => finish(true);
    const onPause = () => {
      if (!el.ended) finish(false);
    };
    try {
      await setSources(el, urls);
      el.playbackRate = rate;
      el.addEventListener('ended', onEnd);
      el.addEventListener('pause', onPause);
      await el.play();
    } catch {
      finish(false);
    }
  });
}

export function stopAll() {
  efektSus();
  main.pause();
  wordEl.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Tek kelimenin okunuşu. Yavaş modda kelime de yavaş okunur. */
export const playWord = (wbw: string) => {
  main.pause();
  return playThrough(wordEl, audioUrls('wbw', wbw), getState().settings.slow ? 0.75 : 1);
};

// ---- Küçük efekt sesleri (WebAudio, dosyasız) ----
let ctx: AudioContext | null = null;
function tone(freqs: number[], dur = 0.12, type: OscillatorType = 'sine', gain = 0.12) {
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const f of freqs) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur * 0.8;
    }
  } catch {
    /* ses kapalı olabilir */
  }
}
export const sfx = {
  correct: () => tone([660, 880, 1175], 0.14),
  star: () => tone([523, 659, 784, 1046, 1318], 0.16, 'triangle'),
  soft: () => tone([392, 349], 0.18, 'sine', 0.06), // yanlışta yumuşak, cezalandırmayan ses
  pop: () => tone([880], 0.08, 'triangle', 0.08),
};

// ---- Ses efektleri: Hüdhüd'ün ötüşü ve kanadı, kedi, su, oyun alanı (src/assets/ses/) ----
// Hepsi tek ayarla açılıp kapanır (settings.kusSesi, Ebeveyn köşesi › Ayarlar › Ses efektleri). Kıraat, kelime,
// çocuğun kaydı çalarken ve mikrofon kaydı sürerken HİÇBİRİ çalmaz. Hüdhüd'ün kendi sesleri (KUS) Hüdhüd konuşurken
// de çalmaz; bahçe sesleri (kedi, su, oyun alanı) konuşmanın altında kalabilir (dosyada konuşmadan alçak).
// Oyun alanı sesleri (kay, boing, toplar) eşya ekranda görünüyorsa çalar (GardenView.oyunSesi).
// Dosyalar: scripts/kus-sesi.py (ötüş, neşeli seri), scripts/ses-temizle.py (diğerleri; ElevenLabs denemelerinden).
export type Efekt = 'otus' | 'neseli' | 'kanat' | 'miyav' | 'mirr' | 'su' | 'sicrama' | 'kay' | 'boing' | 'toplar';
const DOSYA: Record<Efekt, string> = { otus: otusUrl, neseli: neseliUrl, kanat: kanatUrl, miyav: miyavUrl, mirr: mirrUrl, su: suUrl, sicrama: sicramaUrl,
  kay: kayUrl, boing: boingUrl, toplar: toplarUrl };
const KUS: Efekt[] = ['otus', 'neseli', 'kanat'];
/** Aynı ses en erken bu kadar sonra yeniden çalar (ms): üst üste binmesin, art arda dokununca kulak yormasın. */
const ARA: Record<Efekt, number> = { otus: 1500, neseli: 1500, kanat: 700, miyav: 900, mirr: 1500, su: 1500, sicrama: 300,
  kay: 1500, boing: 1600, toplar: 1500 };

/** Hüdhüd şu an konuşuyor mu (voice.ts yazar; döngüsel içe aktarma olmasın diye burada). */
export const konusma = { on: false };
const calar: Partial<Record<Efekt, HTMLAudioElement>> = {};
const son: Partial<Record<Efekt, number>> = {};
const kesildi: Partial<Record<Efekt, number>> = {}; // bir ses susturuldukça artar

/** Bir efekti çalar (izin varsa). Bitince ya da hiç çalmadıysa true; başka bir ses için susturulduysa false döner. */
export function efekt(ad: Efekt): Promise<boolean> {
  if (getState().settings.kusSesi === false) return Promise.resolve(true);
  if (Recorder.aktif || blobCaliyor() || !main.paused || !wordEl.paused) return Promise.resolve(true);
  if (KUS.includes(ad) && (konusma.on || ('speechSynthesis' in window && speechSynthesis.speaking))) return Promise.resolve(true);
  const t = performance.now();
  if (t - (son[ad] ?? -1e9) < ARA[ad]) return Promise.resolve(true);
  son[ad] = t;
  const a = (calar[ad] ??= new Audio(DOSYA[ad]));
  a.currentTime = 0;
  const no = kesildi[ad] ?? 0;
  return new Promise((resolve) => {
    let bitti = false;
    const sonra = () => {
      if (bitti) return;
      bitti = true;
      a.removeEventListener('pause', sonra);
      clearTimeout(zaman);
      resolve(no === (kesildi[ad] ?? 0));
    };
    a.addEventListener('pause', sonra); // kendiliğinden bitince de 'pause' gelir
    const zaman = window.setTimeout(sonra, 3000); // takılırsa bekletme
    a.play().catch(sonra);
  });
}

/** Hüdhüd'ün ötüşü (gelince, dokununca). */
export const otus = () => void efekt('otus');

/** Çalıyorsa susturur; bekleyen efekt() false döner (ardından gelecek cümle söylenmesin). */
const sustur = (ad: Efekt) => {
  const a = calar[ad];
  if (!a || a.paused) return;
  kesildi[ad] = (kesildi[ad] ?? 0) + 1;
  a.pause();
};

/** Hüdhüd'ün sesleri sussun (Hüdhüd konuşmaya başlarken). */
export function kusSus() {
  KUS.forEach(sustur);
}

/** Bütün efektler sussun (kıraat, kelime, kayıt başlarken; ekrandan çıkarken). */
export function efektSus() {
  (Object.keys(calar) as Efekt[]).forEach(sustur);
}
