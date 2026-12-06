// Deneme sayfası (deneme.html): yeni Hüdhüd görünüşü ("hafif B", film tarzı) şu ankiyle yan yana.
// Ebeveyn telefonda açıp hem görünüşe hem akıcılığa bakar. Çocuğun oyununa dokunmaz.
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Hudhud } from './components/Art';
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
  const [tris, setTris] = useState<{ klasik: number; film: number } | null>(null);
  const { fps, low, reset } = useFps();

  // Çizim yükü: iki görünüşün üçgen sayısı (bilgi için; test de bunu okur)
  useEffect(() => {
    import('./hudhud3d/model')
      .then((m) => {
        const count = (look: 'klasik' | 'film') => {
          let n = 0;
          m.buildHoopoe(look).root.traverse((o: any) => {
            const g = o.isMesh ? o.geometry : null;
            if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
          });
          return Math.round(n);
        };
        const t = { klasik: count('klasik'), film: count('film') };
        (window as any).__tris = t;
        setTris(t);
      })
      .catch(() => {});
  }, []);

  const k = (n: number) => `${(n / 1000).toFixed(1).replace('.', ',')} bin`;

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
            <Hudhud size={150} talking={talking} flying={flying} />
            <span class="dn-label">Şu anki</span>
          </div>
          <div>
            <Hudhud size={150} talking={talking} flying={flying} look="film" flip />
            <span class="dn-label new">Yeni</span>
          </div>
        </div>
      </div>

      <div class="dn-card dn-big">
        <Hudhud size={260} talking={talking} flying={flying} look="film" />
        <span class="dn-label new">Yeni Hüdhüd yakından</span>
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
        {tris && (
          <p class="note">
            Çizim yükü: şu anki {k(tris.klasik)}, yeni {k(tris.film)} üçgen.
          </p>
        )}
      </div>
    </div>
  );
}

render(<Deneme />, document.getElementById('app')!);
