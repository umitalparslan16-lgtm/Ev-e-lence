import { getState } from './store';
import { Recorder, blobCaliyor } from './recorder';
import otusUrl from '../assets/ses/hudhud-otus.mp3';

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

/** Bir dosyayı baştan sona çalar; bitince ya da durdurulunca çözülür (true = sonuna kadar çaldı). */
export function playThrough(el: HTMLAudioElement, urls: string[], rate = 1): Promise<boolean> {
  otusSus();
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
  otusSus();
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

// ---- Hüdhüd'ün kuş sesi (3 kısa ötüş, ~0.6 sn; scripts/kus-sesi.py) ----
// Kuş gelince, dokununca ve kutlamadan inince öter. Hüdhüd konuşurken, kıraat/kelime/kayıt çalarken ve
// mikrofon kaydı sürerken ASLA ötmez. Ses dosyada kısık (konuşmadan ~6 dB alçak); Ayarlar'dan kapatılabilir.
/** Hüdhüd şu an konuşuyor mu (voice.ts yazar; döngüsel içe aktarma olmasın diye burada). */
export const konusma = { on: false };
let otusEl: HTMLAudioElement | null = null;
let otusSon = -1e9;

export function otus() {
  if (getState().settings.kusSesi === false) return;
  if (konusma.on || Recorder.aktif || blobCaliyor()) return;
  if (!main.paused || !wordEl.paused) return;
  if ('speechSynthesis' in window && speechSynthesis.speaking) return;
  const t = performance.now();
  if (t - otusSon < 1500) return; // üst üste binmesin
  otusSon = t;
  otusEl ??= new Audio(otusUrl);
  otusEl.currentTime = 0;
  otusEl.play().catch(() => {});
}

let otusNo = 0; // otusSus her çağrıldığında artar

export function otusSus() {
  otusNo++;
  otusEl?.pause();
}

/** Ötüş çalıyorsa bitince (en geç 1.2 sn), çalmıyorsa hemen fn. Kuşa dokununca önce öter, sonra konuşur;
 * ötüş başka bir ses için susturulduysa fn hiç çağrılmaz (yeni ekranın sesinin üstüne eski cümle gelmesin). */
export function otusBitince(fn: () => void) {
  const el = otusEl;
  if (!el || el.paused) return fn();
  const no = otusNo;
  let bitti = false;
  const son = () => {
    if (bitti) return;
    bitti = true;
    el.removeEventListener('pause', son);
    el.removeEventListener('ended', son);
    clearTimeout(t);
    if (no === otusNo) fn();
  };
  el.addEventListener('pause', son); // kendiliğinden bitince de 'pause' gelir
  el.addEventListener('ended', son);
  const t = window.setTimeout(son, 1200);
}
