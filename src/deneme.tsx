// Deneme sayfası (deneme.html): yeni görünüşler oyuna geçmeden önce burada denenir. Ebeveyn telefonda açıp hem
// görünüşe hem akıcılığa (kare/sn ölçer) bakar. Çocuğun oyununa dokunmaz.
// 6 Aralık 2026: resimli Hüdhüd burada denendi (60 kare/sn), onaylandı ve oyuna geçti.
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { HudhudResim } from './components/HudhudResim';
import { registerSW } from './lib/sw';
import './styles.css';
import './deneme.css';

/** Ekranın saniyede kaç kez çizildiği (rAF sayımı, yarım saniyede bir güncellenir). */
function useFps() {
  const [fps, setFps] = useState<number | null>(null);
  const [low, setLow] = useState<number | null>(null);
  const lowRef = useRef<number | null>(null);
  const reset = () => {
    lowRef.current = null;
    setLow(null);
  };
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let t0 = performance.now();
    const start = t0;
    const tick = (now: number) => {
      frames++;
      if (now - t0 >= 500) {
        const f = Math.round((frames * 1000) / (now - t0));
        setFps(f);
        // açılıştaki ilk saniyeler (yükleme, uçarak gelme) en düşüğe sayılmaz
        if (now - start > 3000 && (lowRef.current === null || f < lowRef.current)) setLow((lowRef.current = f));
        frames = 0;
        t0 = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // arka plandan dönünce en düşük değer yanıltmasın
    const vis = () => document.visibilityState === 'visible' && reset();
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  return { fps, low, reset };
}

const tone = (f: number | null) => (f === null ? '' : f >= 50 ? 'good' : f >= 30 ? 'mid' : 'bad');

function Deneme() {
  const [talking, setTalking] = useState(false);
  const [flying, setFlying] = useState(false);
  const { fps, low, reset } = useFps();

  return (
    <div class="screen deneme">
      <div class="topbar">
        <a class="btn small" href="./">
          ← Uygulamaya dön
        </a>
        <div class="topbar-title">Hüdhüd denemesi</div>
        <button class={`fps ${tone(fps)}`} onClick={reset} aria-label="Akıcılık ölçer">
          <b>{fps ?? '…'}</b>
          <small>kare/sn</small>
        </button>
      </div>

      <div class="dn-card">
        <div class="dn-pair">
          <div>
            <HudhudResim size={74} talking={talking} flying={flying} />
            <span class="dn-label">Haritada</span>
          </div>
          <div>
            <HudhudResim size={120} talking={talking} flying={flying} flip />
            <span class="dn-label">Rehber boyu</span>
          </div>
        </div>
      </div>

      <div class="dn-card dn-big">
        <HudhudResim size={260} talking={talking} flying={flying} />
        <span class="dn-label new">Hüdhüd yakından</span>
      </div>

      <div class="dn-row">
        <button class={`btn ${talking ? 'primary' : ''}`} onClick={() => setTalking(!talking)}>
          🗣️ {talking ? 'Sustur' : 'Konuş'}
        </button>
        <button class={`btn ${flying ? 'primary' : ''}`} onClick={() => setFlying(!flying)}>
          🕊️ {flying ? 'Kon' : 'Uç'}
        </button>
      </div>

      <div class="dn-card dn-info">
        <p>
          <b>Akıcılık:</b> sağ üstteki sayı ekranın saniyede kaç kez çizildiğini gösterir.{' '}
          <span class="good">50 ve üstü akıcı</span>, <span class="mid">30-50 idare eder</span>, <span class="bad">30'un altı kasıyor</span>.
        </p>
        <p>
          En düşük: <b class={tone(low)}>{low ?? '…'}</b> kare/sn. Sayfayı bir dakika açık bırakın, Konuş ve Uç düğmelerini deneyin, sonra bu sayıya
          bakın. (Sayıya dokununca en düşük değer sıfırlanır.)
        </p>
        <p>Kuşlara dokununca zıplar ya da havalanır.</p>
        <p class="note">Sürüm: {__BUILD__}</p>
      </div>
    </div>
  );
}

render(<Deneme />, document.getElementById('app')!);
// Bu sayfa da yeni sürüm gelince kendini yenilesin (yoksa telefon eski deneme sayfasını göstermeye devam eder)
registerSW();
