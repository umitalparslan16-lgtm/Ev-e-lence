import { useEffect, useState } from 'preact/hooks';
import { PAGES, ayahsOf, pageByNo, doneLine } from './data';
import { listRecKeys } from './recorder';

export type Section = 'listen' | 'read' | 'play';
export const SECTIONS: Section[] = ['listen', 'read', 'play'];

export type PageProg = Record<Section, boolean> & { heard: string[] };

export type GardenThing = { slot: number; kind: string };

export type Settings = {
  reciter: 'husary' | 'minshawy';
  slow: boolean;
  help: boolean; // şedde/cezim renklendirme
  sessionMin: number;
  voiceName: string;
  fontScale: number;
  readyVoice: boolean; // hazır (Emel) sesi kullan
  needApproval: boolean; // yeni durak için ebeveynin kayıtları onaylaması gereksin
};

export type State = {
  v: number; // veri sürümü
  childName: string;
  setupDone: boolean;
  prog: Record<number, PageProg>;
  seeds: number; // harcanabilir yıldız
  gold: number; // harcanabilir altın yıldız
  totalStars: number;
  totalGold: number;
  approved: string[]; // altın yıldız verilen (ebeveynin onayladığı) ayetler
  ayahStars: string[]; // okunup ilk kez kaydedildiği için yıldız verilmiş ayetler (Oku: her ayete 1 yıldız)
  recSynced: boolean; // eski kayıtların ayet yıldızları verildi mi (bir kez; sıfırlamadan sonra yeniden verilmez)
  redo: string[]; // ebeveynin "tekrar okusun" dediği ayetler
  unlocked: number; // açılmış en büyük durak (bir kez açılan bir daha kilitlenmez)
  news: number; // onayla yeni açılan durak: ana ekranda müjdelenecek (0 = yok)
  garden: GardenThing[];
  toys: string[]; // kedinin oyuncakları
  settings: Settings;
  day: { date: string; seconds: number; repeats: string[]; breakShown: boolean };
};

const KEY = 'hudhud-v1';
const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD

const fresh = (): State => ({
  v: 4,
  childName: '',
  setupDone: false,
  prog: {},
  seeds: 0,
  gold: 0,
  totalStars: 0,
  totalGold: 0,
  approved: [],
  ayahStars: [],
  recSynced: true,
  redo: [],
  unlocked: 1,
  news: 0,
  garden: [],
  toys: [],
  settings: { reciter: 'husary', slow: false, help: true, sessionMin: 15, voiceName: '', fontScale: 1, readyVoice: true, needApproval: true },
  day: { date: today(), seconds: 0, repeats: [], breakShown: false },
});

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) {
      // v2: eski 3. durak (Bakara 6-16 tam sayfa) artık 4 parçaya bölündü. Kazanılmış yıldızlar,
      // tohumlar ve bahçe kalır; yeni parçalar sıfırdan başlar.
      if (!s.v) {
        if (s.prog) delete s.prog[3];
        s.v = 2;
      }
      // v3: yeni durak için ebeveyn onayı. O ana kadar açılmış duraklar açık kalır.
      if (s.v < 3) {
        const full = (no: number) => {
          const p = s.prog?.[no];
          return !!(p && p.listen && p.read && p.play);
        };
        let m = 1;
        for (const p of PAGES) if (p.no > 1 && full(p.no - 1)) m = p.no;
        else if (p.no > 1) break;
        s.unlocked = m;
        s.v = 3;
      }
      // v4: Oku bölümünde her ayete bir yıldız. Okuması biten duraklarda o bölüm için 1 yıldız
      // almıştı; ayet sayısına tamamlansın (eksik kalanlar) ve ayetler yıldızlı sayılsın.
      if (s.v < 4) {
        const got = new Set<string>(s.ayahStars ?? []);
        for (const p of PAGES) {
          if (!s.prog?.[p.no]?.read) continue;
          const keys = ayahsOf(p).map((a) => a.key);
          const extra = keys.filter((k) => !got.has(k)).length - 1;
          keys.forEach((k) => got.add(k));
          if (extra > 0) {
            s.seeds = (s.seeds ?? 0) + extra;
            s.totalStars = (s.totalStars ?? 0) + extra;
          }
        }
        s.ayahStars = [...got];
        s.recSynced = false; // yarım kalan duraklardaki kayıtlı ayetler: açılışta syncAyahStars
        s.v = 4;
      }
      const f = fresh();
      return { ...f, ...s, settings: { ...f.settings, ...s.settings } };
    }
  } catch {
    /* boş başla */
  }
  return fresh();
}

let state: State = load();
save(); // sürüm geçişi hemen kaydedilsin
const subs = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* depolama dolu/kapalı olabilir */
  }
}

export const getState = () => state;

export function update(fn: (s: State) => void) {
  const next = structuredClone(state);
  fn(next);
  state = next;
  save();
  subs.forEach((f) => f());
}

export function useStore(): State {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return state;
}

export function resetAll() {
  const keep = { childName: state.childName, setupDone: state.setupDone, settings: state.settings };
  state = { ...fresh(), ...keep };
  save();
  subs.forEach((f) => f());
}

// ---- İlerleme kuralları ----
export const progOf = (s: State, no: number): PageProg =>
  s.prog[no] ?? { listen: false, read: false, play: false, heard: [] };
export const starsOf = (s: State, no: number) => SECTIONS.filter((k) => progOf(s, no)[k]).length;
/** Duraktaki bütün ayet kayıtları ebeveynce onaylandı mı? */
export const stopApproved = (s: State, no: number) => ayahsOf(pageByNo(no)).every((a) => s.approved.includes(a.key));

/** Kurallara göre açılabilecek en büyük durak: önceki durak 3 yıldız (+ onay gerekiyorsa tüm kayıtları onaylı). */
function unlockedMax(s: State) {
  let m = 1;
  for (const p of PAGES) {
    if (p.no === 1) continue;
    const prev = p.no - 1;
    const ok = p.no <= s.unlocked || (starsOf(s, prev) === 3 && (!s.settings.needApproval || stopApproved(s, prev)));
    if (!ok) break;
    m = p.no;
  }
  return m;
}
export const isUnlocked = (s: State, no: number) => no <= unlockedMax(s);

/** Durak bitti (3 yıldız) ama sonraki durak ebeveyn onayını bekliyor. */
export const waitingApproval = (s: State, no: number) =>
  no < PAGES.length && starsOf(s, no) === 3 && isUnlocked(s, no) && !isUnlocked(s, no + 1);

/** Ebeveyn onayı bekleyen duraklar. */
export const pendingStops = (s: State) => PAGES.filter((p) => waitingApproval(s, p.no)).map((p) => p.no);

/** Açılan durakları kalıcı kaydet; onayla açıldıysa ana ekranda müjdelensin. */
function bumpUnlocked(byApproval: boolean) {
  const m = unlockedMax(getState());
  if (m > getState().unlocked)
    update((d) => {
      d.unlocked = m;
      if (byApproval) d.news = m;
    });
}

/** Şu anki durak: açılmış ama tamamlanmamış (ya da onay bekleyen) ilk durak. */
export function currentPage(s: State) {
  for (const p of PAGES) if (isUnlocked(s, p.no) && (starsOf(s, p.no) < 3 || waitingApproval(s, p.no))) return p.no;
  return PAGES[PAGES.length - 1].no;
}

/** Durak bitince söylenecek cümle: sonraki durak açıldıysa kutlama, açılmadıysa "onay bekleniyor". */
export function doneLineFor(no: number) {
  if (waitingApproval(getState(), no)) return 'onayBekle' as const;
  return doneLine(no);
}

export type AwardResult = { kind: 'new' | 'repeat' | 'none'; pageDone: boolean };

/** Dinle/Oyna bölümü bitince yıldız ver. İlk sefer: kalıcı yıldız + 1 tohum. Tekrar: günde bölüm başına 1 tohum. */
export function award(no: number, sec: Section): AwardResult {
  const s = getState();
  const p = progOf(s, no);
  if (!p[sec]) {
    update((d) => {
      d.prog[no] = { ...progOf(d, no), [sec]: true };
      d.seeds += 1;
      d.totalStars += 1;
    });
    bumpUnlocked(false);
    return { kind: 'new', pageDone: starsOf(getState(), no) === 3 };
  }
  return repeatStar(`${no}:${sec}`);
}

/** Aynı iş gün içinde tekrar yapılınca bir kez 1 tohum. */
function repeatStar(tag: string): AwardResult {
  rollDay();
  if (getState().day.repeats.includes(tag)) return { kind: 'none', pageDone: false };
  update((d) => {
    d.day.repeats.push(tag);
    d.seeds += 1;
  });
  return { kind: 'repeat', pageDone: false };
}

/**
 * Oku: bir ayet kaydedildi. Okuma en zor iş olduğu için her ayete ayrı yıldız:
 * ilk kayıtta kalıcı 1 yıldız, sonra tekrar okuyunca günde ayet başına 1 yıldız.
 */
export function awardAyah(key: string): AwardResult {
  if (!getState().ayahStars.includes(key)) {
    update((d) => {
      d.ayahStars.push(key);
      d.seeds += 1;
      d.totalStars += 1;
    });
    return { kind: 'new', pageDone: false };
  }
  return repeatStar(`ayah:${key}`);
}

/** Durağın bütün ayetleri okundu: Oku bölümü tamam (yıldızları ayet ayet verildi). Durak bitti mi? */
export function completeRead(no: number): boolean {
  if (progOf(getState(), no).read) return false;
  update((d) => void (d.prog[no] = { ...progOf(d, no), read: true }));
  bumpUnlocked(false);
  return starsOf(getState(), no) === 3;
}

/** Bu cihazda kaydı olup henüz yıldızı verilmemiş ayetlere yıldızını ver (yeni kurala geçişte bir kez işe yarar). */
export async function syncAyahStars() {
  if (getState().recSynced) return 0;
  const all = new Set(PAGES.flatMap((p) => ayahsOf(p).map((a) => a.key)));
  const recs = (await listRecKeys('rec:')).map((k) => k.slice(4)).filter((k) => all.has(k));
  const missing = [...new Set(recs)].filter((k) => !getState().ayahStars.includes(k));
  update((d) => {
    d.recSynced = true;
    d.ayahStars.push(...missing);
    d.seeds += missing.length;
    d.totalStars += missing.length;
  });
  return missing.length;
}

export function markHeard(no: number, key: string) {
  const p = progOf(getState(), no);
  if (p.heard.includes(key)) return;
  update((d) => {
    const q = progOf(d, no);
    d.prog[no] = { ...q, heard: [...q.heard, key] };
  });
}

/** Ebeveyn bir ayet kaydını onaylar: 🌟 altın yıldız + yeni durak açılabilir. */
export function approve(key: string) {
  if (getState().approved.includes(key)) return false;
  update((d) => {
    d.approved.push(key);
    d.redo = d.redo.filter((k) => k !== key);
    d.gold += 1;
    d.totalGold += 1;
  });
  bumpUnlocked(true);
  return true;
}

/** Ebeveyn "tekrar okusun" der: ayet turuncu işaretlenir, çocuk yeniden kaydedince kalkar. */
export function requestRedo(key: string) {
  update((d) => {
    if (!d.redo.includes(key)) d.redo.push(key);
    d.approved = d.approved.filter((k) => k !== key);
  });
}
export function clearRedo(key: string) {
  if (getState().redo.includes(key)) update((d) => void (d.redo = d.redo.filter((k) => k !== key)));
}
export const clearNews = () => update((d) => void (d.news = 0));
/** Ayar değişince (ör. onay şartı kapatılınca) açılabilecek durakları aç. */
export const refreshUnlocked = () => bumpUnlocked(false);

export function rollDay() {
  if (getState().day.date !== today()) {
    update((d) => {
      d.day = { date: today(), seconds: 0, repeats: [], breakShown: false };
    });
  }
}

// ---- Gezinme (kaydedilmez) ----
export type Route =
  | { name: 'home' }
  | { name: 'station'; page: number }
  | { name: 'listen'; page: number }
  | { name: 'read'; page: number }
  | { name: 'play'; page: number }
  | { name: 'garden' }
  | { name: 'parent' };

let route: Route = { name: 'home' };
const navSubs = new Set<() => void>();
export function go(r: Route) {
  route = r;
  navSubs.forEach((f) => f());
  window.scrollTo(0, 0);
}
export function useRoute(): Route {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    navSubs.add(f);
    return () => void navSubs.delete(f);
  }, []);
  return route;
}
