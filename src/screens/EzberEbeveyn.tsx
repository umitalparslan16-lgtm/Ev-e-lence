import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore, update, bugun } from '../lib/store';
import { Recorder, loadRec, saveRec, deleteRec, listRecKeys, playBlob, stopBlob } from '../lib/recorder';
import { sfx, stopAll } from '../lib/audio';
import {
  BOLUMLER, sira, hal, bekleyenler, ezberlenenler, onayla, birazDaha, biliyor, siraTasi, siraSifirla, siraDegisti, simdiki, sesSec, sesi, onayOdulu, ezbKey,
  ezsKey, type Dua,
} from '../lib/ezber';
import { sirayla, ezSus, parcaSesleri, kayitYenilendi } from '../lib/ezberSes';

// Ebeveyn köşesi › 📿 Ezber: onay bekleyen ezberler (dinle, zorlandığı parçalar, onayla / biraz daha çalışsın),
// tekrar takvimi, ezber albümü, sıra-ses-günlük dualar, her duanın metni (kitabınızla karşılaştırın) ve sesi
// olmayan dualar için kendi sesinizle parça kaydı.

const tarih = (g: string) => new Date(g + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

export function EzberEbeveyn() {
  const s = useStore();
  const bek = bekleyenler(s);
  const ezb = ezberlenenler(s);
  const [toast, setToast] = useState('');
  const { calan, cal, hocaCal } = useCalar();
  useEffect(() => () => (stopBlob(), ezSus(), stopAll()), []);
  return (
    <div class="panel ezber-ebeveyn">
      {toast && <div class="unlock-toast">{toast}</div>}
      <p class="note">
        Çocuğunuz bir duayı 3 adımda ezberler; sonunda ezbere okuyup size gönderir. Dinleyip 🌟 Onayla derseniz dua
        ezberlenmiş sayılır, bahçesinde ağacı çiçek açar ve ödül alır. Takıldığı parçaları işaretleyip "Biraz daha çalışsın"
        diyebilirsiniz. Lütfen her duanın metnini aşağıdan kendi kitabınızla karşılaştırın.
      </p>
      <h4>⏳ Onay bekleyen</h4>
      {bek.length === 0 && <p class="muted">Şu an onay bekleyen ezber yok. 👍</p>}
      {bek.map((d) => (
        <OnayKutusu d={d} calan={calan} cal={cal} hocaCal={hocaCal} onToast={setToast} />
      ))}

      {ezb.length > 0 && (
        <>
          <h4>💧 Tekrar takvimi</h4>
          <div class="ez-kutu">
            {ezb.map((d) => {
              const e = s.ezber[d.id];
              const g = e.sula?.gun ?? '';
              return (
                <div class="sat">
                  <span class="ad">🌸 {d.ad}</span>
                  <em>{g <= bugun() ? '💧 bugün sulanacak' : `sonraki: ${tarih(g)}`}</em>
                </div>
              );
            })}
          </div>
          <h4>🎞️ Ezber albümü</h4>
          <p class="muted">Onayladığınız okuyuşlar burada saklanır (yedeğe de girer).</p>
          <div class="ez-kutu">
            {ezb.map((d) => (
              <div class="sat">
                <span class="ad">
                  {d.ad} <em>· {tarih(s.ezber[d.id].onay!)}</em>
                </span>
                <button class="btn small" onClick={() => cal(ezbKey(d.id))} aria-label="Okuyuşu dinle">
                  {calan === ezbKey(d.id) ? '⏸️' : '▶️'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <h4>⚙️ Sıra, ses ve günlük dualar</h4>
      <label class="field">
        Okuyucunun sesi
        <select value={s.settings.ezberSes} onChange={(e) => update((d) => void (d.settings.ezberSes = (e.target as HTMLSelectElement).value as any))}>
          <option value="cocuk">👧 Çocuk sesi</option>
          <option value="hoca">🧔 Hoca sesi (surelerde Husarî)</option>
        </select>
        <span class="muted">Bir duada seçilen ses yoksa öbürü çalar.</span>
      </label>
      <label class="check">
        <input type="checkbox" checked={s.settings.gunlukDua} onChange={(e) => update((d) => void (d.settings.gunlukDua = (e.target as HTMLInputElement).checked))} />
        Günlük dualar da listede olsun (yemek, uyku duası)
      </label>
      <SiraListesi calan={calan} cal={cal} hocaCal={hocaCal} />
    </div>
  );
}

/** Kayıt ve hoca sesi çalar (aynı anda biri). */
function useCalar() {
  const [calan, setCalan] = useState('');
  async function cal(key: string) {
    stopBlob();
    ezSus();
    if (calan === key) return setCalan('');
    const r = await loadRec(key);
    if (!r) return setCalan('');
    setCalan(key);
    await playBlob(r.blob);
    setCalan((c) => (c === key ? '' : c));
  }
  async function hocaCal(key: string, ps: Parameters<typeof sirayla>[0]) {
    stopBlob();
    ezSus();
    if (calan === key) return setCalan('');
    setCalan(key);
    await sirayla(ps);
    setCalan((c) => (c === key ? '' : c));
  }
  return { calan, cal, hocaCal };
}

type Calar = ReturnType<typeof useCalar>;

function OnayKutusu({ d, calan, cal, hocaCal, onToast }: { d: Dua; onToast: (t: string) => void } & Calar) {
  const s = useStore();
  const e = s.ezber[d.id];
  const [zor, setZor] = useState<number[]>([]);
  const [kayit, setKayit] = useState(false);
  useEffect(() => void loadRec(ezbKey(d.id)).then((r) => setKayit(!!r)), [d.id]);
  const v = sesi(s, d);
  const n = onayOdulu(d, e);
  return (
    <div class="ez-onay" data-id={d.id}>
      <div class="ust">
        📿 {d.ad} <span class="muted">· {new Date(e.gonderildi!).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
        {e.biliyor && <span class="muted"> · "biliyor" (ödülün yarısı)</span>}
      </div>
      <div class="alt2">
        {kayit ? (
          <button class="btn" onClick={() => cal(ezbKey(d.id))}>
            {calan === ezbKey(d.id) ? '⏸️' : '▶️'} Çocuğunuz
          </button>
        ) : (
          <span class="muted">Kayıt yok (telefonda mikrofon yok ya da size okudu).</span>
        )}
        {v && (
          <button class="btn" onClick={() => hocaCal(`hoca:${d.id}`, v.p)}>
            {calan === `hoca:${d.id}` ? '⏸️' : '▶️'} {v.ses === 'cocuk' ? 'Örnek (çocuk)' : 'Örnek (hoca)'}
          </button>
        )}
      </div>
      <div class="zor">
        Zorlandığı parçalar:
        {d.p.map((_, k) => (
          <b class={zor.includes(k) ? 'on' : ''} onClick={() => setZor((z) => (z.includes(k) ? z.filter((x) => x !== k) : [...z, k]))}>
            {k + 1}
          </b>
        ))}
      </div>
      <div class="alt2">
        <button
          class="btn gold"
          onClick={() => {
            stopBlob();
            const g = onayla(d.id);
            if (g) {
              sfx.star();
              onToast(`🌸 ${d.ad} ezberlendi! +${g} 🌟 +${g} ⭐. Çocuğunuz ana ekranda kutlamayı görecek.`);
            }
          }}
        >
          🌟 Onayla (+{n} 🌟 +{n} ⭐)
        </button>
        <button
          class="btn"
          onClick={() => {
            stopBlob();
            birazDaha(d.id, zor);
            onToast(`🔁 ${d.ad}: biraz daha çalışacak${zor.length ? ` (parça ${zor.map((k) => k + 1).join(', ')})` : ''}.`);
          }}
        >
          🔁 Biraz daha çalışsın
        </button>
      </div>
    </div>
  );
}

/** Ezber sırası: çocuk duaları bu sırayla ezberler (yarım kalan önce, sonra sıradaki ilk dua). Liste gerçek sırayı
 * numaralı gösterir; ▲▼ bir duayı bölümünden bağımsız taşır (ör. Fâtiha'yı Sübhâneke'nin önüne almak için). */
function SiraListesi({ calan, cal, hocaCal }: Calar) {
  const s = useStore();
  const l = sira({ ...s, settings: { ...s.settings, gunlukDua: true } });
  const cur = simdiki(s);
  const bolumAd = Object.fromEntries(BOLUMLER);
  const [acik, setAcik] = useState('');
  return (
    <div class="ez-kutu ez-sira-liste">
      <div class="ust">
        <span>Ezber sırası</span>
        {siraDegisti(s) && (
          <button class="btn small" onClick={() => confirm('Sıra varsayılana dönsün mü? (Temel, Namaz duaları, Sureler, Büyük dualar, Günlük dualar) Çocuğun ilerlemesi değişmez.') && siraSifirla()}>
            ↺ Varsayılan sıra
          </button>
        )}
      </div>
      <p class="muted">Çocuk duaları bu sırayla ezberler: yarım kalan dua önce, sonra listedeki sıradaki dua. ▲▼ ile değiştirebilirsiniz.</p>
      {l.map((d, n) => {
        const h = hal(s, d.id);
        const e = s.ezber[d.id];
        return (
          <>
            <div class={`sat ${cur?.id === d.id ? 'simdi' : ''}`} data-id={d.id}>
              <span class="ad">
                <b class="no">{n + 1}.</b> {h === 'bitti' ? '🌸' : h === 'bekliyor' ? '🌳' : h === 'calisiyor' ? '🌿' : '🌱'} {d.ad}
                <small class="bol"> · {bolumAd[d.bolum]}</small>
                {cur?.id === d.id && <em class="simdi-not"> · şimdi</em>}
                {!d.ses.cocuk && !d.ses.hoca && <em> · sesi yok</em>}
              </span>
              <button class="btn small" aria-label="Yukarı" onClick={() => siraTasi(d.id, -1)} disabled={n === 0}>
                ▲
              </button>
              <button class="btn small" aria-label="Aşağı" onClick={() => siraTasi(d.id, 1)} disabled={n === l.length - 1}>
                ▼
              </button>
              {h !== 'bitti' && h !== 'bekliyor' && (
                <button class={`btn small ${e?.biliyor ? 'on' : ''}`} onClick={() => biliyor(d.id, !e?.biliyor)} aria-label="Biliyor">
                  {e?.biliyor ? '✔ biliyor' : 'biliyor?'}
                </button>
              )}
              <button class="btn small" onClick={() => setAcik(acik === d.id ? '' : d.id)} aria-label="Metni gör">
                📜
              </button>
            </div>
            {acik === d.id && <MetinVeSes d={d} calan={calan} cal={cal} hocaCal={hocaCal} />}
          </>
        );
      })}
    </div>
  );
}

/** Duanın metni parça parça; her parçanın sesi (hazır ses ya da sizin kaydınız). Sesi olmayan duada kendi sesinizle kaydedin. */
function MetinVeSes({ d, calan, cal, hocaCal }: { d: Dua } & Calar) {
  const s = useStore();
  const [kayitli, setKayitli] = useState<Set<number>>(new Set());
  const [kaydeden, setKaydeden] = useState(-1);
  const rec = useRef(new Recorder());
  const yenile = () => listRecKeys(`ezs:${d.id}:`).then((ks) => setKayitli(new Set(ks.map((x) => +x.split(':')[2]))));
  useEffect(() => {
    yenile();
    return () => rec.current.cancel();
  }, [d.id]);
  const hazir = !!(d.ses.cocuk || d.ses.hoca);
  const ses = parcaSesleri(s, d, kayitli);
  async function kaydet(k: number) {
    if (kaydeden === k) {
      const b = await rec.current.stop();
      setKaydeden(-1);
      if (b) await saveRec(ezsKey(d.id, k), b);
      kayitYenilendi(d.id, k);
      return yenile();
    }
    if (kaydeden >= 0) return;
    try {
      stopAll();
      await rec.current.start(30, () => kaydet(k));
      setKaydeden(k);
    } catch {
      alert('Mikrofon izni verilmedi.');
    }
  }
  return (
    <div class="ez-metin">
      {hazir && (
        <div class="ez-sesler">
          {(['cocuk', 'hoca'] as const).map(
            (v) =>
              d.ses[v] && (
                <button class={`btn small ${sesi(s, d)?.ses === v ? 'on' : ''}`} onClick={() => sesSec(d.id, v)}>
                  {v === 'cocuk' ? '👧 Çocuk' : '🧔 Hoca'}
                </button>
              )
          )}
          <button class="btn small" onClick={() => hocaCal(`tum:${d.id}`, ses.p.filter(Boolean) as any)}>
            {calan === `tum:${d.id}` ? '⏸️' : '▶️'} Hepsi
          </button>
        </div>
      )}
      {!hazir && <p class="muted">Bu duanın hazır sesi yok. Her parçayı 🎙️ ile kendi sesinizle kaydedebilirsiniz; çocuğunuz sizin sesinizle ezberler.</p>}
      {d.p.map((ws, k) => (
        <div class="pr">
          <span class="muted">{k + 1}</span>
          <span class="mushaf" dir="rtl" lang="ar">
            {ws.join(' ')}
          </span>
          {ses.p[k] && (
            <button class="btn small" aria-label="Parçayı dinle" onClick={() => hocaCal(`p:${d.id}:${k}`, [ses.p[k]])}>
              {calan === `p:${d.id}:${k}` ? '⏸️' : '▶️'}
            </button>
          )}
          {!hazir && (
            <>
              <button class={`btn small ${kaydeden === k ? 'rec-on' : ''}`} onClick={() => kaydet(k)} disabled={kaydeden >= 0 && kaydeden !== k}>
                {kaydeden === k ? '⏹️' : '🎙️'}
              </button>
              {kayitli.has(k) && (
                <button
                  class="btn small"
                  aria-label="Kaydı sil"
                  onClick={async () => {
                    await deleteRec(ezsKey(d.id, k));
                    kayitYenilendi(d.id, k);
                    yenile();
                  }}
                >
                  🗑️
                </button>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

