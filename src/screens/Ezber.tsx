import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore, go, getState, type State } from '../lib/store';
import { say, setBubble, lineText, type LineId } from '../lib/voice';
import { sfx, stopAll } from '../lib/audio';
import { Recorder, saveRec, loadRec, listRecKeys, playBlob, stopBlob } from '../lib/recorder';
import { arNum, clusters } from '../lib/data';
import {
  BOLUMLER, SAKLI_TUR, dua, hal, sira, simdiki, acilir, susayanlar, bekleyenler, ezberlenenler, torenBekleyen, sesi, basla,
  parcaOgrendi, sakliTur, tekrarTur, gonder, sulandi, torenBitti, sesSec, onayOdulu, kelimeSayisi, ezbKey,
  type Dua, type Hal,
} from '../lib/ezber';
import { parcaCal, sirayla, ezSus, parcaSuresi, onYukle, parcaSesleri, hiz } from '../lib/ezberSes';
import { Guide, TopBar, Screen } from '../components/UI';
import { HudhudResim } from '../components/HudhudResim';
import { useWakeLock } from './Listen';

// Ezber ekranları: ana ekrandaki 📿 kutusu, Ezberim rafı, 3 adım (dinle ve söyle, saklı kelimeler, ezbere oku),
// tekrar, 💧 sulama ve tören. Kurallar: src/lib/ezber.ts.

const SIMGE: Record<Hal, string> = { sira: '🌱', calisiyor: '🌿', bekliyor: '🌳', bitti: '🌸' };
const ADIM_AD = ['🎧 Dinle ve söyle', '👻 Saklı kelimeler', '🎙️ Ezbere oku'];

const ezIcin = (id: string): LineId => `ezt_${id}` as LineId;

/** Tespih: her ezber bir boncuk (dua mor, sure altın). */
export function Tespih({ s, buyuk, yeni }: { s: State; buyuk?: boolean; yeni?: string }) {
  const l = ezberlenenler(s);
  const bos = Math.max(0, (buyuk ? 0 : 9) - l.length);
  return (
    <span class={`tespih ${buyuk ? 'buyuk' : ''}`} aria-label={`${l.length} ezber`}>
      {l.map((d) => (
        <i class={`${d.bolum === 'sure' ? 's' : 'd'} ${d.id === yeni ? 'yeni' : ''}`} />
      ))}
      {Array.from({ length: bos }, () => (
        <i />
      ))}
    </span>
  );
}

/** Ana ekrandaki 📿 Ezberim kutusu. */
export function EzberKutu() {
  const s = useStore();
  const cur = simdiki(s);
  const su = susayanlar(s).length;
  const bek = bekleyenler(s).length;
  return (
    <button class="home-tile ezber" onClick={() => go({ name: 'ezber' })}>
      {su > 0 && <span class="ez-damla">💧 {su}</span>}
      <span class="ht-ico">📿</span>
      <b>Ezberim</b>
      <span class="ht-sub">{cur ? `${SIMGE[hal(s, cur.id)]} ${cur.ad}` : bek ? '🌳 onayda' : '🌸 hepsi'}</span>
      <Tespih s={s} />
    </button>
  );
}

// ---------------- Raf ----------------
export function EzberRaf() {
  const s = useStore();
  const cur = simdiki(s);
  const su = susayanlar(s);
  const bek = bekleyenler(s);
  const l = sira(s);
  useEffect(() => {
    if (su.length) say('ezSula');
    else if (cur && !s.ezber[cur.id]) say(ezIcin(cur.id));
    else setBubble(cur ? `${cur.ad}: ${ADIM_AD[(s.ezber[cur.id]?.adim ?? 1) - 1]}` : lineText('ezBekliyor'));
    return () => stopAll();
  }, []);
  const ac = (d: Dua) => {
    const h = hal(getState(), d.id);
    if (h === 'bitti') return go({ name: 'ezberCalis', id: d.id, is: 'tekrar' });
    if (!acilir(getState(), d.id)) return void say('ezSirada');
    go({ name: 'ezberCalis', id: d.id });
  };
  return (
    <Screen class="ezber-raf">
      <TopBar back={{ name: 'home' }} title="📿 Ezberim" />
      <Guide />
      <div class="ez-wrap">
        {cur && <SimdiKart s={s} d={cur} />}
        {su.map((d) => (
          <div class="ez-sula">
            <span style={{ fontSize: '2rem' }}>💧</span>
            <span class="m">
              {d.ad} susadı!
              <small>Okuyup ağacını sula · +1 ⭐</small>
            </span>
            <button class="btn su" onClick={() => go({ name: 'ezberCalis', id: d.id, is: 'sula' })}>
              Sula
            </button>
          </div>
        ))}
        {bek.map((d) => (
          <div class="ez-ok" onClick={() => go({ name: 'ezberCalis', id: d.id })}>
            🌳 {d.ad}: anne-babanın onayını bekliyor
          </div>
        ))}
        {BOLUMLER.map(([b, ad]) => {
          const ds = l.filter((d) => d.bolum === b);
          if (!ds.length) return null;
          const n = ds.filter((d) => hal(s, d.id) === 'bitti').length;
          return (
            <>
              <div class="ez-bolum">
                <span>{ad}</span>
                <small>
                  {n} / {ds.length}
                </small>
              </div>
              <div class="ez-raf">
                {ds.map((d) => {
                  const h = hal(s, d.id);
                  const e = s.ezber[d.id];
                  const sus = h === 'bitti' && su.includes(d);
                  return (
                    <button
                      class={`ez-kart ${h} ${cur?.id === d.id ? 'simdi' : ''} ${h === 'sira' && cur?.id !== d.id ? 'sira' : ''}`}
                      onClick={() => ac(d)}
                      data-id={d.id}
                    >
                      {sus && <span class="rozet">💧</span>}
                      {h === 'bekliyor' && <span class="rozet onay">👪</span>}
                      <i>{SIMGE[h]}</i>
                      {d.ad}
                      <small>
                        {h === 'bitti'
                          ? 'ezberledi'
                          : h === 'bekliyor'
                            ? 'onayda'
                            : h === 'calisiyor'
                              ? `adım ${e.adim}/3`
                              : cur?.id === d.id
                                ? 'şimdi'
                                : 'sırada'}
                      </small>
                    </button>
                  );
                })}
              </div>
            </>
          );
        })}
      </div>
    </Screen>
  );
}

function SimdiKart({ s, d }: { s: State; d: Dua }) {
  const e = s.ezber[d.id];
  const adim = e?.adim ?? 1;
  return (
    <div class="ez-simdi">
      <h3>
        <span>
          {SIMGE[hal(s, d.id)]} {d.ad}
        </span>
        <small class="ez-adimno">Adım {adim}/3</small>
      </h3>
      <div class="alt">
        {ADIM_AD[adim - 1]}
        {adim === 1 && ` · ${e?.parca ?? 0}/${d.p.length} parça`}
        {adim === 2 && ` · ${e?.tur ?? 0}/${SAKLI_TUR} tur`}
      </div>
      <button class="btn mor big" onClick={() => go({ name: 'ezberCalis', id: d.id })}>
        {e ? '▶️ Devam' : '▶️ Başla'}
      </button>
    </div>
  );
}

// ---------------- Ortak parçalar ----------------
/** Duanın metni. sinif(k, i): k. parçanın i. kelimesinin sınıfı. */
function DuaMetni({
  d,
  sinif,
  onKelime,
  calan = -1,
}: {
  d: Dua;
  sinif: (k: number, i: number, g: number) => string;
  onKelime?: (g: number) => void;
  calan?: number;
}) {
  let g = 0;
  return (
    <div class="read-card ezk">
      <div class="mushaf ez" dir="rtl" lang="ar">
        {d.p.map((ws, k) => (
          <span class={`ez-p ${calan === k ? 'calan' : ''}`} data-k={k}>
            {ws.map((w, i) => {
              const gi = g++;
              const c = sinif(k, i, gi);
              const ipucu = c.includes('ipucu') ? clusters(w)[0] : undefined;
              return (
                <>
                  <span class={`w ${c}`} data-g={gi} data-h={ipucu} onClick={() => onKelime?.(gi)}>
                    {w}
                  </span>{' '}
                </>
              );
            })}
            <span class="ez-no">{arNum(k + 1)}</span>{' '}
          </span>
        ))}
      </div>
    </div>
  );
}

function Asama({ adim }: { adim: number }) {
  return (
    <div class="ez-asama">
      {ADIM_AD.map((a, i) => (
        <b class={i + 1 === adim ? 'cur' : i + 1 < adim ? 'ok' : ''}>{i + 1 === adim ? a : a.split(' ')[0]}</b>
      ))}
    </div>
  );
}

function SesSecici({ d }: { d: Dua }) {
  const s = useStore();
  if (!d.ses.cocuk || !d.ses.hoca) return null;
  const v = sesi(s, d)!;
  return (
    <div class="ez-sesler">
      <button class={`btn ${v.ses === 'cocuk' ? 'on' : ''}`} onClick={() => (ezSus(), sesSec(d.id, 'cocuk'))}>
        👧 Çocuk sesi
      </button>
      <button class={`btn ${v.ses === 'hoca' ? 'on' : ''}`} onClick={() => (ezSus(), sesSec(d.id, 'hoca'))}>
        🧔 Hoca sesi
      </button>
    </div>
  );
}

/** Seçilen ses yoksa öbür sese geçildiğini söyleyen küçük not. */
function SesNotu({ d }: { d: Dua }) {
  const s = useStore();
  const v = sesi(s, d);
  if (!v || v.ses === v.secilen) return null;
  return <p class="ez-sayac">{v.secilen === 'hoca' ? '🧔 Hoca sesi yok, 👧 çocuk sesi çalıyor' : '👧 Çocuk sesi yok, 🧔 hoca sesi çalıyor'}</p>;
}

/** Ebeveynin parça kayıtları (hazır ses yoksa). */
function useEbeveynKayit(id: string) {
  const [k, setK] = useState<Set<number>>(new Set());
  useEffect(() => {
    listRecKeys(`ezs:${id}:`).then((ks) => setK(new Set(ks.map((x) => +x.split(':')[2]))));
  }, [id]);
  return k;
}

/** Süresi dolunca dolan halka ("Senin sıran"). */
function Halka({ sure, onDolu, metin = 'Senin sıran!' }: { sure: number; onDolu: () => void; metin?: string }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let dolu = false;
    const t = setInterval(() => {
      const x = Math.min(1, (performance.now() - t0) / (sure * 1000));
      setP(x);
      if (x >= 1 && !dolu) {
        dolu = true;
        onDolu();
        clearInterval(t);
      }
    }, 80);
    return () => clearInterval(t);
  }, [sure]);
  return (
    <div class="ez-halka" style={{ background: `conic-gradient(var(--mor) 0 ${p * 100}%, #e9defd ${p * 100}% 100%)` }}>
      <div>
        <span>🗣️</span>
        {metin}
      </div>
    </div>
  );
}

function Kazanc({ n, ne, children }: { n: number; ne: string; children?: any }) {
  useEffect(() => {
    sfx.star();
  }, []);
  return (
    <div class="ez-kazanc">
      <div class="ez-kazanc-y">+{n} ⭐</div>
      <p>{ne}</p>
      {children}
    </div>
  );
}

/** Seçilen ipucu düzeyi: saklı kelimeye 1. dokunuş ilk harf, 2. dokunuş kelimenin kendisi. */
function useIpucu() {
  const [ip, setIp] = useState<Record<number, number>>({});
  return {
    ip,
    dokun: (g: number) => setIp((x) => ({ ...x, [g]: Math.min(2, (x[g] ?? 0) + 1) })),
    sifirla: () => setIp({}),
  };
}
const sakliSinif = (sakli: boolean, ip: number) => (!sakli || ip >= 2 ? (sakli ? 'acik' : '') : ip === 1 ? 'ipucu' : 'gizli');

/** Kelimelerin saklanma sırası (dua başına sabit, karışık). */
function sakliSira(d: Dua) {
  const n = kelimeSayisi(d);
  let h = 0;
  for (const c of d.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------- Çalışma ekranı ----------------
export function EzberCalis({ id, is }: { id: string; is?: 'tekrar' | 'sula' }) {
  const s = useStore();
  const d = dua(id);
  // Gösterilen bölüm, ödül ekranı görünürken değişmesin: yalnız açılışta ve "devam"da (yenile) yeniden hesaplanır
  const [anahtar, setAnahtar] = useState(0);
  const yenile = () => setAnahtar((a) => a + 1);
  useEffect(() => {
    if (d && !is && acilir(getState(), id)) basla(id);
    if (d) onYukle(d);
    return () => {
      ezSus();
      stopBlob();
      stopAll();
    };
  }, [id]);
  const var_ = !!s.ezber[id];
  const g = useMemo(() => {
    const st = getState();
    return { h: hal(st, id), adim: st.ezber[id]?.adim, tur: st.ezber[id]?.tur };
  }, [anahtar, var_, id]);
  if (!d) return null;
  const k = `${id}-${anahtar}`;
  let ic;
  if (is === 'sula' && g.h === 'bitti') ic = <Sula d={d} key={k} />;
  else if (g.h === 'bitti') ic = <Tekrar d={d} key={k} />;
  else if (g.h === 'bekliyor') ic = <Bekliyor d={d} key={k} />;
  else if (!var_) ic = null;
  else if (g.adim === 1) ic = <Adim1 d={d} yenile={yenile} key={k} />;
  else if (g.adim === 2) ic = <Adim2 d={d} yenile={yenile} key={k} />;
  else ic = <Adim3 d={d} key={k} />;
  return (
    <Screen class="ezber-calis">
      <TopBar back={{ name: 'ezber' }} title={`📿 ${d.ad}`} />
      <Guide />
      <div class="ez-wrap">{ic}</div>
    </Screen>
  );
}

type Adim = { tur: 'isinma' | 'yeni' | 'hepsi'; k: number[]; tekrar?: number };

/** 1. adım: ısınma (öğrenilmiş parçalar, zorlananlar önce) → yeni parça (3 kez) → baştan hepsi birlikte. */
function Adim1({ d, yenile }: { d: Dua; yenile: () => void }) {
  const s = useStore();
  const e = s.ezber[d.id];
  const kayit = useEbeveynKayit(d.id);
  const ses = parcaSesleri(s, d, kayit);
  const [plan, setPlan] = useState<Adim[] | null>(null);
  const [i, setI] = useState(0);
  const [faz, setFaz] = useState<'dinle' | 'sen'>('dinle');
  const [calan, setCalan] = useState(-1);
  const [hazir, setHazir] = useState(false);
  const [bitti, setBitti] = useState(0);
  const [yavas, setYavas] = useState(getState().settings.slow);
  const canli = useRef(true);
  useWakeLock(!!plan && !bitti);
  useEffect(() => {
    if (!e.parca) say(ezIcin(d.id));
    else setBubble(`${e.parca}/${d.p.length} parça öğrendin. Haydi devam!`);
    return () => void (canli.current = false);
  }, []);

  function kur() {
    const k = e.parca;
    const once = Array.from({ length: k }, (_, j) => j);
    const isin = [...new Set([...e.zor.filter((z) => z < k), ...once.slice(-2)])].slice(0, 3);
    const p: Adim[] = isin.map((j) => ({ tur: 'isinma', k: [j] }));
    for (let r = 1; r <= 3; r++) p.push({ tur: 'yeni', k: [k], tekrar: r });
    if (k >= 1) p.push({ tur: 'hepsi', k: Array.from({ length: k + 1 }, (_, j) => j) });
    setPlan(p);
    setI(0);
    setFaz('dinle');
    setBitti(0);
  }

  const adim = plan?.[i];
  // Sıra değişince: blok başında Hüdhüd ne yapılacağını söyler, sonra okuyucu okur, sonra "Senin sıran"
  useEffect(() => {
    if (!adim || faz !== 'dinle') return;
    let iptal = false;
    setHazir(false);
    (async () => {
      const ilk = i === 0 || plan![i - 1].tur !== adim.tur;
      if (ilk) await say(adim.tur === 'isinma' ? 'ezIsinma' : adim.tur === 'yeni' ? (e.parca ? 'ezYeni' : 'ezBasla') : 'ezHepsi');
      if (iptal || !canli.current) return;
      const ps = adim.k.map((k) => ses.p[k]);
      if (ps.some((p) => !p)) return setCalan(-2); // ses yok: anne-baba okur
      await sirayla(ps, yavas, (j) => setCalan(adim.k[j]));
      if (iptal || !canli.current) return;
      setCalan(-1);
      setFaz('sen');
      if (ilk) say('ezSenin');
      else setBubble(lineText('ezSenin'));
    })();
    return () => {
      iptal = true;
      ezSus();
    };
  }, [plan, i, faz]);

  function soyledim() {
    if (!plan) return;
    sfx.pop();
    if (i + 1 < plan.length) {
      setI(i + 1);
      setFaz('dinle');
      return;
    }
    const g = parcaOgrendi(d.id);
    setBitti(g || -1);
    say('ezParcaBitti');
  }

  const sure = adim ? adim.k.reduce((t, k) => t + parcaSuresi(ses.p[k], d.p[k].length), 0) * (yavas ? 1.33 : 1) * 1.25 + 1 : 3;
  const aktif = new Set(adim?.k ?? []);
  const sinif = (k: number) =>
    calan === k || (!plan && k === e.parca) ? 'yeni' : aktif.has(k) ? (adim!.tur === 'yeni' ? 'yeni' : '') : k < e.parca ? 'ogrendi' : k === e.parca ? 'solgun' : 'sonra';

  if (bitti) {
    const sonra = getState().ezber[d.id];
    return (
      <>
        <Asama adim={1} />
        <DuaMetni d={d} sinif={(k) => (k < sonra.parca ? 'ogrendi' : 'sonra')} />
        <Kazanc n={Math.max(0, bitti)} ne={`${sonra.parca}/${d.p.length} parça öğrendin!`}>
          {sonra.adim === 1 ? (
            <div class="ez-dugmeler">
              <button class="btn mor genis" onClick={kur}>
                ➕ Bir parça daha
              </button>
              <button class="btn" onClick={() => go({ name: 'ezber' })}>
                Bitir
              </button>
            </div>
          ) : (
            <button class="btn mor genis" onClick={yenile}>
              Sonraki adım: {ADIM_AD[sonra.adim - 1]} ▶️
            </button>
          )}
        </Kazanc>
      </>
    );
  }

  return (
    <>
      <Asama adim={1} />
      <div class="ez-parca">
        {d.p.map((_, k) => (
          <span class={k < e.parca ? 'ok' : k === e.parca ? 'cur' : ''}>{k + 1}</span>
        ))}
      </div>
      <DuaMetni d={d} sinif={(k) => sinif(k)} calan={calan} />
      {!plan ? (
        <>
          <div class="ez-plan">
            {e.parca > 0 && (
              <span>
                <b>🔁</b> ısınma
              </span>
            )}
            <span class="cur">
              <b>✨</b> {e.parca + 1}. parça
            </span>
            {e.parca > 0 && (
              <span>
                <b>🔗</b> hepsi
              </span>
            )}
          </div>
          <button class="btn mor big" onClick={kur}>
            ▶️ Başla
          </button>
          <SesSecici d={d} />
          <SesNotu d={d} />
          {!ses.ses && <p class="ez-sayac">👪 Bu duanın sesi yok: annen ya da baban okusun, sen tekrar et.</p>}
        </>
      ) : faz === 'dinle' ? (
        <div class="ez-sira">
          {calan === -2 ? (
            <>
              <p class="ez-sayac">👪 Annen ya da baban bu parçayı okusun.</p>
              <button class="btn mor genis" onClick={() => (setCalan(-1), setFaz('sen'))}>
                Dinledim ✓
              </button>
            </>
          ) : (
            <p class="ez-sayac">🎧 Dinle…</p>
          )}
        </div>
      ) : (
        <div class="ez-sira">
          <Halka key={i} sure={sure * hiz()} onDolu={() => setHazir(true)} metin={adim!.tur === 'hepsi' ? 'Hepsini söyle!' : 'Senin sıran!'} />
          {adim!.tur === 'yeni' && (
            <div class="ez-nokta">
              {[1, 2, 3].map((r) => (
                <i class={r <= adim!.tekrar! ? 'on' : ''} />
              ))}
              3 kez söyle
            </div>
          )}
          {adim!.tur === 'isinma' && <div class="ez-nokta">🔁 Hatırlıyor musun?</div>}
          <div class="ez-dugmeler">
            <button class="btn round mid" aria-label="Bir daha dinle" onClick={() => setFaz('dinle')} disabled={calan === -2}>
              🎧
            </button>
            <button class="btn mor genis" disabled={!hazir} onClick={soyledim}>
              ✓ Söyledim
            </button>
            <button class={`btn round mid ${yavas ? 'on' : ''}`} aria-label="Yavaş" onClick={() => setYavas(!yavas)}>
              🐢
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** 2. adım (ve tekrar): kelimelerin bir kısmı saklı; çocuk okur, takılınca kelimeye dokunur. */
function SakliOkuma({ d, oran, ust, onBitti }: { d: Dua; oran: number; ust: any; onBitti: () => void }) {
  const s = useStore();
  const kayit = useEbeveynKayit(d.id);
  const ses = parcaSesleri(s, d, kayit);
  const sirasi = useMemo(() => sakliSira(d), [d.id]);
  const n = kelimeSayisi(d);
  const sakli = useMemo(() => new Set(sirasi.slice(0, Math.ceil(n * oran))), [oran]);
  const { ip, dokun } = useIpucu();
  const [calan, setCalan] = useState(-1);
  const [hazir, setHazir] = useState(false);
  const sure = d.p.reduce((t, ws, k) => t + parcaSuresi(ses.p[k], ws.length), 0) * 0.7 + 2;
  useEffect(() => {
    const t = setTimeout(() => setHazir(true), sure * 1000 * hiz());
    return () => clearTimeout(t);
  }, []);
  async function dinle() {
    if (calan >= 0) return ezSus(), setCalan(-1);
    await sirayla(ses.p, getState().settings.slow, setCalan);
    setCalan(-1);
  }
  return (
    <>
      {ust}
      <DuaMetni d={d} sinif={(_k, _i, g) => sakliSinif(sakli.has(g), ip[g] ?? 0)} onKelime={(g) => sakli.has(g) && (sfx.pop(), dokun(g))} calan={calan} />
      <p class="ez-sayac">👆 Takılırsan saklı kelimeye dokun: önce ilk harfi, sonra kelimenin kendisi görünür.</p>
      <div class="ez-dugmeler">
        {ses.ses && (
          <button class="btn round mid" aria-label="Dinle" onClick={dinle}>
            {calan >= 0 ? '⏸️' : '🎧'}
          </button>
        )}
        <button class={`btn mor genis ${hazir ? '' : 'dolum'}`} disabled={!hazir} onClick={onBitti} style={{ '--sure': `${sure * hiz()}s` } as any}>
          ✓ Okudum
        </button>
      </div>
      <SesSecici d={d} />
    </>
  );
}

function Adim2({ d, yenile }: { d: Dua; yenile: () => void }) {
  const s = useStore();
  const e = s.ezber[d.id];
  const tur = e.tur + 1;
  const [kazanc, setKazanc] = useState(0);
  useEffect(() => {
    if (e.tur === 0) say('ezSakli');
    else setBubble(`${tur}. tur: kelimelerin ${tur === SAKLI_TUR ? 'hepsi' : `${tur}/4'ü`} saklı.`);
  }, []);
  if (kazanc) {
    const sonra = getState().ezber[d.id];
    return (
      <>
        <Asama adim={2} />
        <Kazanc n={kazanc} ne={sonra.adim === 3 ? 'Saklı kelimeler bitti!' : `${sonra.tur}/${SAKLI_TUR} tur bitti!`}>
          <div class="ez-dugmeler">
            <button class="btn mor genis" onClick={yenile}>
              {sonra.adim === 3 ? `Sonraki adım: ${ADIM_AD[2]} ▶️` : 'Bir tur daha ▶️'}
            </button>
            <button class="btn" onClick={() => go({ name: 'ezber' })}>
              Bitir
            </button>
          </div>
        </Kazanc>
      </>
    );
  }
  return (
    <SakliOkuma
      d={d}
      oran={tur / SAKLI_TUR}
      ust={
        <>
          <Asama adim={2} />
          <div class="ez-tur">
            {Array.from({ length: SAKLI_TUR }, (_, r) => (
              <i class={r < tur ? 'on' : ''} />
            ))}
            {tur}. tur
          </div>
        </>
      }
      onBitti={() => {
        const g = sakliTur(d.id);
        setKazanc(g || 1);
        say(getState().ezber[d.id].adim === 3 ? 'ezSakliBitti' : 'ezParcaBitti');
      }}
    />
  );
}

/** Ezberlenmiş (ya da onay bekleyen) duayı tekrar: kelimelerin çoğu saklı. */
function Tekrar({ d }: { d: Dua }) {
  const [mod, setMod] = useState<'menu' | 'oku' | number>('menu');
  const s = useStore();
  const kayit = useEbeveynKayit(d.id);
  const ses = parcaSesleri(s, d, kayit);
  const [calan, setCalan] = useState(-1);
  useEffect(() => setBubble(`${d.ad}: ezberledin! İstersen dinle ya da tekrar et.`), []);
  if (typeof mod === 'number')
    return (
      <Kazanc n={mod} ne="Tekrar ettin, maşallah!">
        <button class="btn mor genis" onClick={() => go({ name: 'ezber' })}>
          Rafa dön
        </button>
      </Kazanc>
    );
  if (mod === 'oku')
    return (
      <SakliOkuma
        d={d}
        oran={0.75}
        ust={<div class="ez-ok">🔁 Tekrar · +{d.boy === 'uzun' || d.boy === 'buyuk' ? 3 : 2} ⭐</div>}
        onBitti={() => {
          setMod(tekrarTur(d.id));
          say('ezParcaBitti');
        }}
      />
    );
  return (
    <>
      <div class="ez-ok">🌸 Ezberledin · {s.ezber[d.id].onay}</div>
      <DuaMetni d={d} sinif={() => ''} calan={calan} />
      <div class="ez-dugmeler">
        {ses.ses && (
          <button
            class="btn round mid"
            aria-label="Dinle"
            onClick={async () => {
              if (calan >= 0) return ezSus(), setCalan(-1);
              await sirayla(ses.p, false, setCalan);
              setCalan(-1);
            }}
          >
            {calan >= 0 ? '⏸️' : '🎧'}
          </button>
        )}
        <button class="btn mor genis" onClick={() => (ezSus(), setMod('oku'))}>
          🔁 Tekrar et
        </button>
      </div>
      <SesSecici d={d} />
    </>
  );
}

/** Kaydı çalar ya da durdurur. */
function useKayitCal() {
  const [calan, setCalan] = useState('');
  async function cal(ad: string, blob?: Blob | null) {
    stopBlob();
    ezSus();
    if (calan === ad || !blob) return setCalan('');
    setCalan(ad);
    await playBlob(blob);
    setCalan((c) => (c === ad ? '' : c));
  }
  return { calan, setCalan, cal };
}

/** 3. adım: ezbere oku → kendini dinle / hocayı dinle → anne-babaya gönder. */
function Adim3({ d }: { d: Dua }) {
  const s = useStore();
  const e = s.ezber[d.id];
  const kayit = useEbeveynKayit(d.id);
  const ses = parcaSesleri(s, d, kayit);
  const rec = useRef(new Recorder());
  const [durum, setDurum] = useState<'hazir' | 'kayit' | 'bitti' | 'gitti'>('hazir');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [sn, setSn] = useState(0);
  const [kazanc, setKazanc] = useState(0);
  const [hocaCalan, setHocaCalan] = useState(-1);
  const { ip, dokun } = useIpucu();
  const { calan, setCalan, cal } = useKayitCal();
  const mik = Recorder.supported();
  useWakeLock(durum === 'kayit');
  useEffect(() => {
    if (e.zor.length) say('ezBirazDaha');
    else say('ezEzbere');
    return () => rec.current.cancel();
  }, []);
  useEffect(() => {
    if (durum !== 'kayit') return;
    setSn(0);
    const t = setInterval(() => setSn((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [durum]);

  async function basla() {
    ezSus();
    stopBlob();
    setCalan('');
    try {
      stopAll();
      await rec.current.start(60 + kelimeSayisi(d) * 4, bitir);
      setDurum('kayit');
    } catch {
      setBubble('Mikrofon izni gerekiyor.');
    }
  }
  async function bitir() {
    const b = await rec.current.stop();
    setBlob(b);
    setDurum(b ? 'bitti' : 'hazir');
    if (b) say('ezDinle');
  }
  async function hoca() {
    stopBlob();
    setCalan('');
    if (hocaCalan >= 0) return ezSus(), setHocaCalan(-1);
    await sirayla(ses.p, false, setHocaCalan);
    setHocaCalan(-1);
  }
  async function yolla() {
    stopBlob();
    ezSus();
    if (blob) await saveRec(ezbKey(d.id), blob);
    const g = gonder(d.id);
    setKazanc(g);
    setDurum('gitti');
    say('ezGonderildi');
  }

  if (durum === 'gitti')
    return (
      <>
        <Asama adim={3} />
        <Kazanc n={kazanc} ne="Okuyuşun anne-babana gitti. Onaylayınca ağacın çiçek açacak! 🌳">
          <button class="btn mor genis" onClick={() => go({ name: 'ezber' })}>
            Rafa dön
          </button>
        </Kazanc>
      </>
    );

  const zor = new Set(e.zor);
  return (
    <>
      <Asama adim={3} />
      {e.biliyor && <div class="ez-ok">👪 Annen-baban bu duayı bildiğini söyledi: doğrudan ezbere oku!</div>}
      {e.zor.length > 0 && <div class="ez-ok">🟠 Turuncu parçalara dikkat: biraz daha çalışalım.</div>}
      <DuaMetni
        d={d}
        sinif={(k, _i, g) => `${sakliSinif(true, ip[g] ?? 0)} ${zor.has(k) ? 'zor' : ''}`}
        onKelime={(g) => (sfx.pop(), dokun(g))}
        calan={hocaCalan}
      />
      {durum === 'hazir' && (
        <div class="ez-sira">
          {mik ? (
            <button class="btn round huge mic" aria-label="Kayda başla" onClick={basla}>
              🎙️
            </button>
          ) : (
            <p class="ez-sayac">Bu telefonda kayıt yok: anne-babana oku, sonra gönder.</p>
          )}
          <p class="ez-sayac">Yazı saklı. Takılırsan kelimeye dokun.</p>
          {!mik && (
            <button class="btn mor genis" onClick={yolla}>
              📨 Anne-babama haber ver
            </button>
          )}
        </div>
      )}
      {durum === 'kayit' && (
        <div class="ez-sira">
          <button class="btn round huge mic on" aria-label="Kaydı bitir" onClick={bitir}>
            ⏹️
          </button>
          <p class="ez-sayac">🔴 Kaydediliyor… {sn} sn</p>
        </div>
      )}
      {durum === 'bitti' && (
        <>
          <div class="ez-kiyas">
            <button class={`btn ${calan === 'ben' ? 'on' : ''}`} onClick={() => cal('ben', blob)}>
              {calan === 'ben' ? '⏸️' : '▶️'} Kendimi dinle
            </button>
            {ses.ses && (
              <button class={`btn ${hocaCalan >= 0 ? 'on' : ''}`} onClick={hoca}>
                {hocaCalan >= 0 ? '⏸️' : '▶️'} {ses.ses === 'cocuk' ? 'Çocuğu' : 'Hocayı'} dinle
              </button>
            )}
          </div>
          <div class="ez-dugmeler">
            <button class="btn" onClick={() => (setBlob(null), setDurum('hazir'))}>
              🔁 Yeniden oku
            </button>
            <button class="btn mor genis" onClick={yolla}>
              📨 Anne-babama gönder
            </button>
          </div>
        </>
      )}
    </>
  );
}

/** Onay bekleyen dua: kaydını dinleyebilir, bu arada tekrar edebilir. */
function Bekliyor({ d }: { d: Dua }) {
  const { calan, cal } = useKayitCal();
  const [kayit, setKayit] = useState<Blob | null>(null);
  const [tekrar, setTekrar] = useState<'yok' | 'oku' | number>('yok');
  useEffect(() => {
    say('ezBekliyor');
    loadRec(ezbKey(d.id)).then((r) => r && setKayit(r.blob));
  }, []);
  if (typeof tekrar === 'number')
    return (
      <Kazanc n={tekrar} ne="Tekrar ettin, aferin!">
        <button class="btn mor genis" onClick={() => go({ name: 'ezber' })}>
          Rafa dön
        </button>
      </Kazanc>
    );
  if (tekrar === 'oku')
    return (
      <SakliOkuma
        d={d}
        oran={0.75}
        ust={<div class="ez-ok">🔁 Tekrar</div>}
        onBitti={() => {
          setTekrar(tekrarTur(d.id));
          say('ezParcaBitti');
        }}
      />
    );
  return (
    <>
      <div class="ez-bekle">
        <HudhudResim size={110} />
        <p>
          🌳 <b>{d.ad}</b> anne-babanın onayını bekliyor.
        </p>
      </div>
      <div class="ez-dugmeler">
        {kayit && (
          <button class="btn" onClick={() => cal('ben', kayit)}>
            {calan === 'ben' ? '⏸️' : '▶️'} Okuyuşumu dinle
          </button>
        )}
        <button class="btn mor genis" onClick={() => setTekrar('oku')}>
          🔁 Tekrar et
        </button>
      </div>
    </>
  );
}

/** 💧 Sulama: Hüdhüd ilk parçayı okur, çocuk tamamlar (her parçanın yalnız ilk kelimesi görünür). */
function Sula({ d }: { d: Dua }) {
  const s = useStore();
  const kayit = useEbeveynKayit(d.id);
  const ses = parcaSesleri(s, d, kayit);
  const { ip, dokun } = useIpucu();
  const [faz, setFaz] = useState<'basla' | 'oku' | 'nasil' | 'bitti'>('basla');
  const [hazir, setHazir] = useState(false);
  const [calan, setCalan] = useState(-1);
  const sure = d.p.reduce((t, ws, k) => t + parcaSuresi(ses.p[k], ws.length), 0) * 0.6 + 2;
  useEffect(() => {
    let canli = true;
    (async () => {
      await say('ezSula');
      if (!canli) return;
      if (ses.p[0]) {
        setCalan(0);
        await parcaCal(ses.p[0]);
        setCalan(-1);
      }
      if (!canli) return;
      setFaz('oku');
      setTimeout(() => canli && setHazir(true), sure * 1000 * hiz());
    })();
    return () => void (canli = false);
  }, []);
  let gsay = 0;
  const ilkler = new Set(d.p.map((ws) => ((gsay += ws.length), gsay - ws.length)));
  if (faz === 'bitti')
    return (
      <Kazanc n={1} ne="Ağacın suyunu içti! 💧🌸">
        <div class="ez-dugmeler">
          <button class="btn su genis" onClick={() => go({ name: 'garden', bak: `sula:${d.id}` })}>
            🌳 Bahçede gör
          </button>
          <button class="btn" onClick={() => go({ name: 'ezber' })}>
            Rafa dön
          </button>
        </div>
      </Kazanc>
    );
  return (
    <>
      <div class="ez-sulabas">
        <span style={{ fontSize: '2.6rem' }}>💧</span>
        <span class="m">
          {d.ad}
          <small>Hüdhüd başlar, sen tamamla</small>
        </span>
      </div>
      <DuaMetni d={d} sinif={(_k, _i, g) => sakliSinif(!ilkler.has(g), ip[g] ?? 0)} onKelime={(g) => !ilkler.has(g) && (sfx.pop(), dokun(g))} calan={calan} />
      {faz === 'oku' && (
        <div class="ez-dugmeler">
          <button class={`btn su genis ${hazir ? '' : 'dolum'}`} disabled={!hazir} onClick={() => (setFaz('nasil'), say('ezNasil'))}>
            ✓ Bitirdim
          </button>
        </div>
      )}
      {faz === 'nasil' && (
        <div class="ez-nasil">
          Nasıldı?
          <div>
            {[
              ['😊 Kolaydı', true],
              ['🤔 Biraz zorlandım', false],
            ].map(([t, kolay]) => (
              <button
                class="btn"
                onClick={() => {
                  sulandi(d.id, kolay as boolean);
                  setFaz('bitti');
                  say('ezSulandi');
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

// ---------------- Tören ----------------
/** Ebeveyn onayladıktan sonra uygulama açılınca: mor kutlama. */
export function EzberToren() {
  const s = useStore();
  const d = torenBekleyen(s);
  useEffect(() => {
    if (!d) return;
    sfx.star();
    say('ezToren');
  }, [d?.id]);
  if (!d) return null;
  const n = onayOdulu(d, s.ezber[d.id]);
  const kapat = (sonra?: () => void) => {
    torenBitti(d.id);
    sonra?.();
  };
  return (
    <div class="ez-toren" role="dialog">
      {Array.from({ length: 26 }, (_, i) => (
        <i class="kf" style={{ '--i': i, left: `${(i * 37) % 100}%`, background: ['#d7b8ff', '#ff9ad5', '#ffd54f', '#fff'][i % 4] } as any} />
      ))}
      <HudhudResim size={130} flying />
      <h2>
        Maşallah {s.childName}!<br />
        {d.ad} ezberledin!
      </h2>
      <div class="kart">📿 {d.ad}</div>
      <div class="odul">
        <span>+{n} 🌟</span>
        <span>+{n} ⭐</span>
      </div>
      <Tespih s={s} buyuk yeni={d.id} />
      <div class="ez-dugmeler">
        <button class="btn mor genis" onClick={() => kapat(() => go({ name: 'garden', bak: `dua:${d.id}` }))}>
          🌳 Ağacımı gör
        </button>
        <button class="btn" onClick={() => kapat()}>
          Devam
        </button>
      </div>
    </div>
  );
}
