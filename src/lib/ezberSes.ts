import { main, setSources, efektSus } from './audio';
import { loadRec } from './recorder';
import { getState, type State } from './store';
import { sesi, ezsKey, type Dua, type SesParca } from './ezber';

// Ezber sesleri: bir dosyanın içinden parça çalınır ([dosya, başlangıç, bitiş]). Dosya bir kez indirilip bellekte
// tutulur (blob): sarma her telefonda düzgün çalışsın, parça sınırı kaymasın. Kıraat çaları (main) kullanılır:
// okuyucu okurken Hüdhüd konuşmaz, efektler çalmaz, mola cümlesi beklenir (kiraatAn).
// Dosyalar uygulamayla birlikte inmez (public/ezber/, service worker ilk çalınışta saklar).

const HUSARY = 'https://everyayah.com/data/Husary_Muallim_128kbps/';
const bellek = new Map<string, string>();

/** Test ve yavaş telefonlar için: "Senin sıran" süreleri bu katsayıyla çarpılır (testler küçültür). */
export const hiz = () => ((window as any).__ezHiz as number) ?? 1;

async function kaynak(f: string): Promise<string | null> {
  const var_ = bellek.get(f);
  if (var_) return var_;
  if (f.startsWith('ezs:')) {
    const r = await loadRec(f);
    if (!r) return null;
    const u = URL.createObjectURL(r.blob);
    bellek.set(f, u);
    return u;
  }
  const urls = f.startsWith('husary:') ? [`ezber/husary/${f.slice(7)}.mp3`, `${HUSARY}${f.slice(7)}.mp3`] : [f];
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const b = await r.blob();
      if (b.size < 500) continue;
      const o = URL.createObjectURL(b);
      bellek.set(f, o);
      return o;
    } catch {
      /* sıradaki kaynak */
    }
  }
  return urls[urls.length - 1]; // indirilemedi: çalar doğrudan denesin
}

/** Ebeveyn bir parçayı yeniden kaydetti ya da sildi: bellekteki eski ses atılsın. */
export function kayitYenilendi(id: string, k: number) {
  const f = ezsKey(id, k);
  const u = bellek.get(f);
  if (u) URL.revokeObjectURL(u);
  bellek.delete(f);
}

/** Duanın çalınacak parçaları: hazır ses (seçilen, yoksa öbürü), yoksa ebeveynin kayıtları (varsa). */
export function parcaSesleri(s: State, d: Dua, ebeveyn: Set<number>): { p: (SesParca | null)[]; ses: 'cocuk' | 'hoca' | 'ebeveyn' | null } {
  const v = sesi(s, d);
  if (v) return { p: v.p, ses: v.ses };
  if (ebeveyn.size) return { p: d.p.map((_, k) => (ebeveyn.has(k) ? ([ezsKey(d.id, k), 0, 1e6] as SesParca) : null)), ses: 'ebeveyn' };
  return { p: d.p.map(() => null), ses: null };
}

let jeton = 0;
let dizi = 0;

/** Bir parçayı çalar. Sonuna kadar çaldıysa true, durdurulduysa ya da çalınamadıysa false. */
export async function parcaCal([f, bas, son]: SesParca, yavas = false): Promise<boolean> {
  const my = ++jeton;
  efektSus();
  const url = await kaynak(f);
  if (my !== jeton || !url) return false;
  try {
    if (main.src !== new URL(url, location.href).href) await setSources(main, [url]);
  } catch {
    return false;
  }
  if (my !== jeton) return false;
  main.pause();
  main.currentTime = bas;
  main.playbackRate = yavas ? 0.75 : 1;
  (main as any).preservesPitch = true;
  return new Promise<boolean>((resolve) => {
    let bitti = false;
    const sonu = (ok: boolean) => {
      if (bitti) return;
      bitti = true;
      clearInterval(t);
      main.removeEventListener('pause', durdu);
      main.removeEventListener('ended', bitince);
      if (!main.paused) main.pause();
      resolve(ok);
    };
    const t = window.setInterval(() => {
      if (my !== jeton) sonu(false);
      else if (main.currentTime >= son) sonu(true);
    }, 25);
    const durdu = () => sonu(main.currentTime >= son - 0.08);
    const bitince = () => sonu(true);
    main.addEventListener('pause', durdu);
    main.addEventListener('ended', bitince);
    main.play().catch(() => sonu(false));
  });
}

/** Parçaları art arda çalar (aralarında kısa nefes). onParca: çalan parçanın sırası. */
export async function sirayla(ps: (SesParca | null)[], yavas = false, onParca?: (i: number) => void) {
  const my = ++dizi;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    if (!p) continue;
    onParca?.(i);
    const ok = await parcaCal(p, yavas);
    if (!ok || dizi !== my) return false;
    await new Promise((r) => setTimeout(r, 180));
    if (dizi !== my) return false;
  }
  return true;
}

/** Çalan ezber sesini durdur. */
export function ezSus() {
  jeton++;
  dizi++;
  main.pause();
}

/** Parçanın süresi (sn), yoksa kelime sayısından tahmin. */
export const parcaSuresi = (p: SesParca | null, kelime: number) => (p && p[2] < 1e5 ? p[2] - p[1] : 0.8 * kelime + 0.6);

/** Duanın seslerini önceden indir (internet varken; service worker saklar, sonra internetsiz çalar). */
export function onYukle(d: Dua) {
  const s = getState();
  const v = sesi(s, d);
  if (!v) return;
  for (const f of new Set(v.p.map((p) => p[0]))) void kaynak(f);
}
