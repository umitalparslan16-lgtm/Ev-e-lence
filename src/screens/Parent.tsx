import { useEffect, useRef, useState } from 'preact/hooks';
import { PAGES, ayahsOf, pageByNo } from '../lib/data';
import { useStore, update, approve, resetAll, getState, pendingStops, requestRedo, refreshUnlocked } from '../lib/store';
import { Recorder, loadRec, saveRec, deleteRec, recKey, voiceKey, listRecKeys, playBlob, stopBlob } from '../lib/recorder';
import { LINES, lineText, say, trVoices, voiceInfo, type LineId } from '../lib/voice';
import { sfx, stopAll } from '../lib/audio';
import { TopBar, Screen } from '../components/UI';
import { EzberEbeveyn } from './EzberEbeveyn';
import { makeBackup, sendBackup, lastBackup, readBackup, restoreBackup, isProtected } from '../lib/backup';

/** Basit ebeveyn kilidi: çarpma sorusu. */
function Gate({ onOpen }: { onOpen: () => void }) {
  const [q] = useState(() => {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 6 + Math.floor(Math.random() * 4);
    return { a, b };
  });
  const [v, setV] = useState('');
  return (
    <div class="gate">
      <p>Ebeveyn köşesi</p>
      <p class="gate-q">
        {q.a} × {q.b} = ?
      </p>
      <input inputMode="numeric" value={v} onInput={(e) => setV((e.target as HTMLInputElement).value)} />
      <button class="btn primary" onClick={() => (+v === q.a * q.b ? onOpen() : setV(''))}>
        Aç
      </button>
    </div>
  );
}

export function Parent({ sekme }: { sekme?: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'rec' | 'ezber' | 'voice' | 'set' | 'about'>((sekme as any) ?? 'rec');
  useEffect(() => () => (stopBlob(), stopAll()), []);
  return (
    <Screen class="parent">
      <TopBar back={{ name: 'home' }} title="👪 Ebeveyn köşesi" />
      {!open ? (
        <Gate onOpen={() => setOpen(true)} />
      ) : (
        <>
          <div class="tabs">
            {(
              [
                ['rec', 'Kayıtlar'],
                ['ezber', '📿 Ezber'],
                ['voice', 'Hüdhüd sesi'],
                ['set', 'Ayarlar'],
                ['about', 'Hakkında'],
              ] as const
            ).map(([k, l]) => (
              <button class={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
          {tab === 'rec' && <Recordings />}
          {tab === 'ezber' && <EzberEbeveyn />}
          {tab === 'voice' && <VoiceLines />}
          {tab === 'set' && <SettingsPanel />}
          {tab === 'about' && <About />}
        </>
      )}
    </Screen>
  );
}

function Recordings() {
  const s = useStore();
  const [have, setHave] = useState<Set<string>>(new Set());
  const [playing, setPlaying] = useState('');
  const [toast, setToast] = useState('');
  useEffect(() => {
    listRecKeys('rec:').then((ks) => setHave(new Set(ks.map((k) => k.slice(4)))));
  }, []);
  async function play(k: string) {
    if (playing === k) {
      stopBlob();
      return setPlaying('');
    }
    const r = await loadRec(recKey(k));
    if (!r) return;
    setPlaying(k);
    await playBlob(r.blob);
    setPlaying((p) => (p === k ? '' : p));
  }
  /** Onaydan sonra yeni durak açıldıysa ebeveyne de haber ver. */
  function approveKeys(keys: string[]) {
    const before = getState().unlocked;
    let any = false;
    for (const k of keys) any = approve(k) || any;
    if (any) sfx.star();
    const now = getState().unlocked;
    if (now > before) {
      setToast(`🎉 ${now}. durak açıldı! Kızınız ana ekranda müjdeyi duyacak.`);
    }
  }
  const pending = pendingStops(s);
  // onay bekleyen duraklar en üstte, sonra kaydı olan diğerleri
  const order = [...pending.map((n) => pageByNo(n)), ...PAGES.filter((p) => !pending.includes(p.no))];
  return (
    <div class="panel">
      {toast && <div class="unlock-toast">{toast}</div>}
      <p class="note">
        {s.settings.needApproval
          ? 'Bir durağın üç görevi (dinle, oku, oyna) bitince okumasını buradan dinleyin. Her ayeti doğru bulursanız 🌟 Onayla deyin; durağın bütün ayetleri onaylanınca bir sonraki durak açılır. Düzeltilmesi gereken ayete 🔁 basın, o ayeti tekrar okuması istenir.'
          : 'Kızınızın ayet kayıtlarını dinleyin. Beğendiğinizde 🌟 verin; bahçede kedi için hediye alır. (Yeni durak için onay şartı Ayarlar\'da kapalı.)'}
      </p>
      {pending.length === 0 && s.settings.needApproval && <p class="muted">Şu an onay bekleyen durak yok. 👍</p>}
      {order.map((p) => {
        const waits = pending.includes(p.no);
        const list = ayahsOf(p);
        if (!waits && !list.some((a) => have.has(a.key))) return null;
        const missing = list.filter((a) => !s.approved.includes(a.key));
        // "Hepsini onayla" tekrar okuması istenen ayetleri atlar
        const bulk = missing.filter((a) => !s.redo.includes(a.key));
        const redoN = missing.length - bulk.length;
        return (
          <div class={`rec-page ${waits ? 'waiting' : ''}`}>
            <h4>
              {p.no}. durak · {p.title}
            </h4>
            {waits && (
              <>
                <p class="wait-head">
                  ⏳ Onay bekliyor: {missing.length} ayet kaldı. Onaylarsanız {p.no + 1}. durak açılır.
                </p>
                {bulk.length > 0 && (
                  <button class="btn small gold" onClick={() => approveKeys(bulk.map((a) => a.key))}>
                    🌟 {redoN ? 'Kalanları onayla' : 'Hepsini onayla'}
                  </button>
                )}
                {redoN > 0 && <p class="muted">🔁 {redoN} ayeti tekrar okuyacak; yeni kaydı dinleyip onaylayın.</p>}
              </>
            )}
            {list.map((a) => {
              const has = have.has(a.key);
              const ok = s.approved.includes(a.key);
              const redo = s.redo.includes(a.key);
              return (
                <div class={`rec-row ${has ? '' : 'empty'}`}>
                  <span class="rec-name">
                    {a.s === 1 ? 'Fâtiha' : 'Bakara'} {a.a}
                    {redo && <span class="redo-tag"> 🔁 tekrar okuyacak</span>}
                  </span>
                  {has && (
                    <button class="btn small" onClick={() => play(a.key)} aria-label="Dinle">
                      {playing === a.key ? '⏸️' : '▶️'}
                    </button>
                  )}
                  {!has && <span class="muted">kayıt yok</span>}
                  {(has || waits) && (
                    <button class={`btn small ${ok ? 'gold-done' : 'gold'}`} disabled={ok} onClick={() => approveKeys([a.key])}>
                      {ok ? '🌟 onaylı' : '🌟 Onayla'}
                    </button>
                  )}
                  {has && !redo && (
                    <button class="btn small" onClick={() => requestRedo(a.key)} aria-label="Tekrar okusun">
                      🔁
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function VoiceLines() {
  const [have, setHave] = useState<Set<string>>(new Set());
  const [recId, setRecId] = useState<LineId | null>(null);
  const rec = useRef(new Recorder());
  const refresh = () => listRecKeys('voice:').then((ks) => setHave(new Set(ks.map((k) => k.slice(6)))));
  useEffect(() => {
    refresh();
    return () => rec.current.cancel();
  }, []);

  async function toggle(id: LineId) {
    if (recId === id) {
      const blob = await rec.current.stop();
      setRecId(null);
      if (blob) await saveRec(voiceKey(id), blob);
      refresh();
      return;
    }
    if (recId) return;
    try {
      stopAll();
      await rec.current.start(30, () => toggle(id));
      setRecId(id);
    } catch {
      alert('Mikrofon izni verilmedi.');
    }
  }

  return (
    <div class="panel">
      <p class="note">
        Her cümleyi kendi sesinizle kaydedebilirsiniz. 🎙️ ile başlatın, ⏹️ ile bitirin. Kayıtlı cümleler hazır ses yerine
        sizin sesinizle çalar; silerseniz hazır sese döner.
      </p>
      {have.size > 0 && (
        <button
          class="btn small danger"
          onClick={async () => {
            if (!confirm(`Kendi sesinizle kaydettiğiniz ${have.size} cümle silinsin mi? Hepsi hazır sesle çalar.`)) return;
            for (const id of have) await deleteRec(voiceKey(id as LineId));
            refresh();
          }}
        >
          🗑️ Kendi kayıtlarımı sil ({have.size}) · hepsi tek ses olsun
        </button>
      )}
      {(Object.keys(LINES) as LineId[]).map((id) => (
        <div class="line-row">
          <span class="line-text">{lineText(id)}</span>
          <span class="line-btns">
            <button class="btn small" onClick={() => say(id)} aria-label="Dinle">
              ▶️
            </button>
            <button class={`btn small ${recId === id ? 'rec-on' : ''}`} onClick={() => toggle(id)} disabled={!!recId && recId !== id}>
              {recId === id ? '⏹️' : '🎙️'}
            </button>
            {have.has(id) && (
              <button
                class="btn small"
                onClick={async () => {
                  await deleteRec(voiceKey(id));
                  refresh();
                }}
                aria-label="Sil"
              >
                🗑️
              </button>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

function SettingsPanel() {
  const s = useStore();
  const [voices, setVoices] = useState(trVoices());
  useEffect(() => {
    const f = () => setVoices(trVoices());
    speechSynthesis?.addEventListener?.('voiceschanged', f);
    return () => speechSynthesis?.removeEventListener?.('voiceschanged', f);
  }, []);
  const set = (fn: (st: typeof s.settings) => void) => update((d) => fn(d.settings));
  const [own, setOwn] = useState(0);
  useEffect(() => void listRecKeys('voice:').then((ks) => setOwn(ks.length)), []);
  return (
    <div class="panel settings">
      <label class="field">
        Çocuğun adı
        <input value={s.childName} onChange={(e) => update((d) => void (d.childName = (e.target as HTMLInputElement).value.trim()))} />
      </label>
      <label class="field">
        Kâri
        <select value={s.settings.reciter} onChange={(e) => set((st) => void (st.reciter = (e.target as HTMLSelectElement).value as any))}>
          <option value="husary">Husarî (muallim, yavaş) — kelime takibi var</option>
          <option value="minshawy">Minşâvî + çocuklar (öğretici) — ayet takibi</option>
        </select>
      </label>
      <label class="check">
        <input type="checkbox" checked={s.settings.readyVoice} onChange={(e) => set((st) => void (st.readyVoice = (e.target as HTMLInputElement).checked))} />
        Hüdhüd'ün hazır sesini kullan (her yerde aynı ses). Kapatırsanız telefonun yapay sesi konuşur.
      </label>
      <p class="muted">
        Hazır ses: {voiceInfo()}{' '}
        <button class="btn small" onClick={() => say('hosgeldin')}>
          ▶️ Dene
        </button>
      </p>
      {own > 0 && (
        <p class="note">
          ⚠️ {own} cümleyi kendi sesinizle kaydetmişsiniz; o cümlelerde hazır ses yerine sizin sesiniz çalar. Hepsinin tek ses
          olması için "Hüdhüd sesi" sekmesinden silebilirsiniz.
        </p>
      )}
      {!s.settings.readyVoice && (
        <label class="field">
          Telefonun yapay sesi
          <select
            value={s.settings.voiceName}
            onChange={(e) => set((st) => void (st.voiceName = (e.target as HTMLSelectElement).value))}
          >
            <option value="">Varsayılan Türkçe ses</option>
            {voices.map((v) => (
              <option value={v.name}>{v.name}</option>
            ))}
          </select>
          {voices.length === 0 && (
            <span class="muted">Türkçe ses bulunamadı: Ayarlar › Metin okuma çıkışı › Google ses paketinden Türkçe'yi indirin.</span>
          )}
        </label>
      )}
      <label class="field">
        Günlük oturum (dakika): {s.settings.sessionMin}
        <span class="muted">Bahçede geçen süre sayılmaz.</span>
        <input type="range" min="5" max="30" step="5" value={s.settings.sessionMin} onInput={(e) => set((st) => void (st.sessionMin = +(e.target as HTMLInputElement).value))} />
      </label>
      <label class="field">
        Yazı boyu: {Math.round(s.settings.fontScale * 100)}%
        <input type="range" min="0.8" max="1.6" step="0.1" value={s.settings.fontScale} onInput={(e) => set((st) => void (st.fontScale = +(e.target as HTMLInputElement).value))} />
      </label>
      <label class="check">
        <input type="checkbox" checked={s.settings.help} onChange={(e) => set((st) => void (st.help = (e.target as HTMLInputElement).checked))} />
        Yardım modu: şeddeli harfler <b class="sh-sample">mavi</b>, cezimli harfler <b class="sk-sample">yeşil</b>
      </label>
      <label class="check">
        <input
          type="checkbox"
          checked={s.settings.needApproval}
          onChange={(e) => {
            set((st) => void (st.needApproval = (e.target as HTMLInputElement).checked));
            refreshUnlocked();
          }}
        />
        Yeni durak için ebeveyn onayı gereksin (okuma kayıtlarını Kayıtlar sekmesinden dinleyip onaylarsınız)
      </label>
      <label class="check">
        <input type="checkbox" checked={s.settings.kusSesi} onChange={(e) => set((st) => void (st.kusSesi = (e.target as HTMLInputElement).checked))} />
        Ses efektleri: Hüdhüd'ün ötüşü ve kanatları, kedi, su (kıraatte ve kayıtta hiç çalmaz)
      </label>
      <BackupPanel />
      <button
        class="btn danger"
        onClick={() => {
          if (confirm('Yıldızlar, bahçe ve ilerleme sıfırlansın mı? (Ses kayıtları kalır)')) resetAll();
        }}
      >
        İlerlemeyi sıfırla
      </button>
    </div>
  );
}

const fmtDate = (d: Date) =>
  d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Yedek: paylaşma menüsünden Drive'a gönderme ve Drive'daki dosyadan geri yükleme. */
function BackupPanel() {
  const s = useStore();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ready, setReady] = useState<File | null>(null);
  const [last, setLast] = useState(lastBackup());
  const [safe, setSafe] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => void isProtected().then(setSafe), []);

  async function send(file: File) {
    const r = await sendBackup(file);
    if (r === 'needTap') {
      setReady(file);
      return setMsg('Yedek hazır. Göndermek için aşağıdaki düğmeye dokunun.');
    }
    setReady(null);
    if (r === 'cancelled') return setMsg('Yedek gönderilmedi.');
    setLast(lastBackup());
    setMsg(r === 'shared' ? '✅ Yedek gönderildi.' : '✅ Yedek dosyası indirildi.');
  }
  async function backup() {
    setBusy(true);
    setMsg('Yedek hazırlanıyor…');
    try {
      await send(await makeBackup());
    } catch {
      setMsg('Yedek hazırlanamadı.');
    } finally {
      setBusy(false);
    }
  }
  async function restore(f: File) {
    try {
      const { info, data } = await readBackup(f);
      const older = info.totalStars < s.totalStars || info.totalGold < s.totalGold;
      const ok = confirm(
        `Yedek tarihi: ${fmtDate(info.at)}\n` +
          `Yedekte: ⭐ ${info.seeds} · 🌟 ${info.gold} · ${info.recs} ses kaydı\n` +
          `Şu an: ⭐ ${s.seeds} · 🌟 ${s.gold}\n` +
          (older ? '\n⚠️ Yedek, şu anki ilerlemeden eski. Yedekten sonra kazanılanlar kaybolur.\n' : '') +
          '\nŞu anki ilerlemenin yerine bu yedek yüklensin mi?'
      );
      if (!ok) return;
      setBusy(true);
      setMsg('Yedek yükleniyor…');
      await restoreBackup(data);
      setMsg('✅ Yedek yüklendi.');
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      setMsg((e as Error)?.message || 'Yedek yüklenemedi.');
      setBusy(false);
    }
  }

  return (
    <div class="backup">
      <h4>Yedek</h4>
      <p class="muted">
        Yıldızlar, bahçe ve bütün ses kayıtları tek bir dosyaya konur. "Drive'a yedekle"ye basınca açılan menüden Drive'ı seçin.
        Geri yüklerken dosyayı Drive'dan seçmeniz yeterli.
      </p>
      <div class="backup-row">
        <button class="btn primary" disabled={busy} onClick={backup}>
          ☁️ Drive'a yedekle
        </button>
        <button class="btn" disabled={busy} onClick={() => pick.current?.click()}>
          📂 Yedekten geri yükle
        </button>
      </div>
      {ready && (
        <button class="btn primary" onClick={() => send(ready)}>
          📤 Yedeği gönder
        </button>
      )}
      <input
        ref={pick}
        type="file"
        accept=".txt,.json,text/plain,application/json"
        hidden
        onChange={(e) => {
          const el = e.target as HTMLInputElement;
          const f = el.files?.[0];
          el.value = '';
          if (f) restore(f);
        }}
      />
      {msg && <p class="note backup-msg">{msg}</p>}
      <p class="muted">
        {last ? `Son yedek: ${fmtDate(last)}` : 'Henüz yedek alınmadı.'}
        {safe && ' · 🔒 Veriler bu telefonda korumalı.'}
      </p>
    </div>
  );
}

function About() {
  return (
    <div class="panel about">
      <p>
        Bu uygulama reklamsızdır, hesap istemez. Ses kayıtları ve ilerleme yalnızca bu telefonda saklanır.
      </p>
      <h4>Kaynaklar</h4>
      <ul>
        <li>Kur'an metni: Tanzil (tanzil.net) metni temel alınarak Türkiye mushaf imlasına uyarlanmıştır. Lütfen kendi mushafınızla karşılaştırın.</li>
        <li>Kıraat: Mahmud Halil el-Husarî (muallim) ve Muhammed Sıddık el-Minşâvî (öğretici), everyayah.com.</li>
        <li>Kelime sesleri: Quran.com kelime kelime ses kayıtları.</li>
        <li>Kelime zamanlaması: quran-align, Collin Fair (CC BY 4.0).</li>
        <li>Yazı tipi: Scheherazade New, SIL (OFL).</li>
      </ul>
      <h4>Denemeler</h4>
      <p class="note">Yeni görünüşler önce burada denenir; onaylanmadan oyuna geçmez.</p>
      <a class="btn deneme-link" href="./deneme.html">
        🧪 Hüdhüd ve akıcılık denemesi
      </a>
      <p class="note">Sürüm: {__BUILD__}</p>
    </div>
  );
}
