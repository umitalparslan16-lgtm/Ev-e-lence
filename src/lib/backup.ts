import { entries, set } from 'idb-keyval';
import { getState, adoptState, type State } from './store';
import type { Recording } from './recorder';

// Yedek: ilerleme (yıldızlar, bahçe, ayarlar) ve bütün ses kayıtları (çocuğun okumaları + ebeveynin
// Hüdhüd için kaydettiği cümleler) tek bir dosyada. Dosya yalnızca kullanıcı isterse paylaşılır.
// Telefonun paylaşma menüsü .json dosyası kabul etmediği için dosya .txt uzantılıdır (içi JSON).

const MARK = 'hudhud-yedek';
/** Yedeğe giren kayıtlar: ayet okumaları, Hüdhüd için ebeveyn sesi, ezbere okumalar (albüm), ebeveynin dua parça kayıtları. */
const KAYIT = ['rec:', 'voice:', 'ezb:', 'ezs:'];
const LAST = 'hudhud-son-yedek';

type BackupFile = {
  app: typeof MARK;
  v: 1;
  at: string;
  state: State;
  recs: Record<string, { at: number; type: string; data: string }>;
};

export type BackupInfo = { at: Date; seeds: number; gold: number; totalStars: number; totalGold: number; recs: number };

const blobToB64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).slice(String(r.result).indexOf(',') + 1));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

function b64ToBlob(data: string, type: string) {
  const bin = atob(data);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type });
}

export async function makeBackup(): Promise<File> {
  const recs: BackupFile['recs'] = {};
  for (const [k, v] of await entries()) {
    const key = String(k);
    const r = v as Recording | undefined;
    if (!KAYIT.some((p) => key.startsWith(p)) || !(r?.blob instanceof Blob)) continue;
    recs[key] = { at: r.at, type: r.blob.type, data: await blobToB64(r.blob) };
  }
  const now = new Date();
  const body: BackupFile = { app: MARK, v: 1, at: now.toISOString(), state: structuredClone(getState()), recs };
  return new File([JSON.stringify(body)], `Hudhud-yedek-${now.toLocaleDateString('sv')}.txt`, { type: 'text/plain' });
}

/** Paylaşma menüsünü açar (Drive'ı seçmek için). Desteklenmiyorsa dosyayı indirir. */
export async function sendBackup(file: File): Promise<'shared' | 'downloaded' | 'cancelled' | 'needTap'> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Hüdhüd yedeği' });
      markBackup();
      return 'shared';
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === 'AbortError') return 'cancelled';
      // Dosya hazırlanırken dokunuşun süresi dolduysa: bir dokunuş daha gerekir
      if (name === 'NotAllowedError') return 'needTap';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  markBackup();
  return 'downloaded';
}

const markBackup = () => localStorage.setItem(LAST, new Date().toISOString());
export function lastBackup(): Date | null {
  const t = localStorage.getItem(LAST);
  return t ? new Date(t) : null;
}

/** Yedek dosyasını okur ve doğrular. Geçersizse hata fırlatır. */
export async function readBackup(file: File): Promise<{ info: BackupInfo; data: BackupFile }> {
  let data: BackupFile;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('Bu dosya bir Hüdhüd yedeği değil.');
  }
  if (data?.app !== MARK || typeof data.state !== 'object' || !data.state || typeof data.recs !== 'object') {
    throw new Error('Bu dosya bir Hüdhüd yedeği değil.');
  }
  return {
    data,
    info: {
      at: new Date(data.at),
      seeds: data.state.seeds ?? 0,
      gold: data.state.gold ?? 0,
      totalStars: data.state.totalStars ?? 0,
      totalGold: data.state.totalGold ?? 0,
      recs: Object.keys(data.recs).length,
    },
  };
}

/** Yedeği yükler: önce kayıtlar, sonra ilerleme. Yedekte olmayan mevcut kayıtlar silinmez. */
export async function restoreBackup(data: BackupFile) {
  for (const [k, r] of Object.entries(data.recs)) {
    if (!KAYIT.some((p) => k.startsWith(p))) continue;
    await set(k, { blob: b64ToBlob(r.data, r.type), at: r.at } as Recording);
  }
  adoptState(data.state);
}

/** Tarayıcıdan, yer açmak için bu uygulamanın verilerini kendiliğinden silmemesini ister. */
export function protectStorage() {
  navigator.storage?.persist?.().catch(() => {});
}
export const isProtected = () => navigator.storage?.persisted?.().catch(() => false) ?? Promise.resolve(false);
