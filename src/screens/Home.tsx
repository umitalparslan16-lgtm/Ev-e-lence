import { useEffect, useState } from 'preact/hooks';
import { PAGES, ayahsOf } from '../lib/data';
import { useStore, update, go, isUnlocked, starsOf, currentPage, progOf, getState, waitingApproval, clearNews, readTarget, type State } from '../lib/store';
import { say, setBubble, lineText, type LineId } from '../lib/voice';
import { HudhudResim } from '../components/HudhudResim';
import { Guide, Stars, TopBar, Screen, Celebrate } from '../components/UI';
import { EzberKutu, EzberToren } from './Ezber';

export function Setup() {
  const [name, setName] = useState('');
  return (
    <Screen class="setup">
      <HudhudResim size={200} />
      <h1>Hüdhüd ile Kur'an</h1>
      <p class="note">Ebeveyn için: Hüdhüd çocuğunuzu adıyla karşılayacak. Ad ve kayıtlar yalnızca bu telefonda saklanır.</p>
      <label class="field">
        Çocuğun adı
        <input value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} placeholder="Ad" />
      </label>
      <button
        class="btn primary big"
        disabled={!name.trim()}
        onClick={() => {
          update((s) => {
            s.childName = name.trim();
            s.setupDone = true;
          });
          say('hosgeldin');
        }}
      >
        Başla ▶️
      </button>
    </Screen>
  );
}

/** Ebeveynin tekrar okunmasını istediği ayetin durağı (yoksa 0). */
const redoStop = (s: State) => PAGES.find((p) => isUnlocked(s, p.no) && ayahsOf(p).some((a) => s.redo.includes(a.key)))?.no ?? 0;

function dailyTask(s: State): { line: LineId; page: number } {
  const r = redoStop(s);
  if (r) return { line: 'tekrarOku', page: r };
  const no = currentPage(s);
  if (waitingApproval(s, no)) return { line: 'gorevOnay', page: no };
  const p = progOf(s, no);
  if (!p.listen) return { line: 'gorevDinle', page: no };
  if (!p.read) return { line: 'gorevOku', page: no };
  if (!p.play) return { line: 'gorevOyna', page: no };
  return { line: 'gorevTekrar', page: no };
}

// Harita: duraklar aşağıdan yukarı kıvrılan bir yol üzerinde. Sonda 2 "yakında" durağı.
const SOON = 2;
const STEP = 112; // duraklar arası dikey mesafe (px)
const XS = [26, 72, 34, 70, 28, 66];
const spots = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ x: XS[i % XS.length], y: (n - i - 0.5) * STEP + 20 }));
const DECO = ['🌳', '🌷', '🌲', '🌼', '⛰️', '🌻', '🍄', '🌿'];

let homeVisits = 0;

export function Home() {
  const s = useStore();
  const task = dailyTask(s);
  const cur = currentPage(s);
  // Ebeveyn onaylayınca açılan yeni durak: kutlama ile müjdele
  const [news] = useState(s.news);
  const [showNews, setShowNews] = useState(!!s.news);
  useEffect(() => {
    if (s.news) clearNews();
  }, []);

  // Ana ekrana her dönüşte balonda günün görevi yazsın (açılış selamı hariç)
  useEffect(() => {
    if (homeVisits++ > 0 && !news) setBubble(lineText(task.line));
  }, []);
  return (
    <Screen class="home">
      <TopBar parent />
      <Guide />
      <div class="home-tiles uc">
        {showNews && <Celebrate line="acildi" icon="🎉" onDone={() => setShowNews(false)} />}
        {!showNews && <EzberToren />}
        <button class="home-tile task" onClick={() => go({ name: task.line === 'tekrarOku' ? 'read' : 'station', page: task.page })}>
          <span class="ht-ico">🎯</span>
          <b>Günün görevi</b>
          <span class="ht-sub">{task.line === 'gorevOnay' ? '👪 onay bekliyor' : task.line === 'tekrarOku' ? `🔁 ${task.page}. durak` : `${task.page}. durak ▶️`}</span>
        </button>
        <EzberKutu />
        <button class="home-tile garden" onClick={() => go({ name: 'garden' })}>
          <span class="ht-ico">🏡</span>
          <b>Bahçem</b>
          <span class="ht-sub">
            🌷 {s.garden.length} · ⭐ {s.seeds}
          </span>
        </button>
      </div>

      <MapView cur={cur} />
    </Screen>
  );
}

function MapView({ cur }: { cur: number }) {
  const s = useStore();
  const n = PAGES.length + SOON;
  const pts = spots(n);
  const H = n * STEP + 40;
  const d = pts
    .map((p, i) => {
      if (i === 0) return `M${p.x} ${p.y}`;
      const q = pts[i - 1];
      const my = (p.y + q.y) / 2;
      return `C${q.x} ${my} ${p.x} ${my} ${p.x} ${p.y}`;
    })
    .join(' ');

  // Şu anki durak ekranda görünmüyorsa oraya kaydır
  useEffect(() => {
    const el = document.querySelector('.stop.current');
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div class="map" style={{ height: `${H}px` }}>
      <svg class="map-path" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
        <path
          d={d}
          fill="none"
          stroke="#e8d6a8"
          stroke-width="10"
          stroke-linecap="round"
          stroke-dasharray="0.1 16"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      {pts.map((p, i) => (
        <span class="deco" style={{ left: `${p.x > 50 ? 6 + (i % 3) * 3 : 82 - (i % 3) * 3}%`, top: `${p.y - 30}px` }}>
          {DECO[i % DECO.length]}
        </span>
      ))}

      {pts.map((pos, i) => {
        const page = PAGES[i];
        const style = { left: `${pos.x}%`, top: `${pos.y}px` };
        if (!page) {
          return (
            <div class="stop soon" style={style}>
              <span class="stop-num">{i + 1}</span>
              <span class="stop-label">yakında</span>
            </div>
          );
        }
        const open = isUnlocked(s, page.no);
        const waits = !open && waitingApproval(s, page.no - 1);
        const stars = starsOf(s, page.no);
        const first = page.part === 1 && page.parts > 1;
        const pageDone = PAGES.filter((q) => q.mp === page.mp).every((q) => starsOf(s, q.no) === 3);
        return (
          <>
            {first && (
              <span class={`page-sign ${pageDone ? 'done' : ''}`} style={{ left: `${pos.x > 50 ? 22 : 78}%`, top: `${pos.y + 18}px` }}>
                📖 Sayfa {page.mp}
                {pageDone && ' ✓'}
              </span>
            )}
            <button
              class={`stop ${open ? 'open' : 'locked'} ${page.no === cur ? 'current' : ''} ${stars === 3 ? 'done' : ''}`}
              style={style}
              onClick={() => (open ? go({ name: 'station', page: page.no }) : say(waits ? 'gorevOnay' : 'durakSec'))}
              aria-label={`${page.no}. durak ${page.title}`}
            >
              <span class={`stop-num ${waits ? 'waits' : ''}`}>{open ? page.no : waits ? '👪' : '🔒'}</span>
              {waits && <span class="stop-wait">onay bekliyor</span>}
              {page.parts > 1 && <span class="stop-part">{page.part}/{page.parts}</span>}
              <Stars n={stars} />
              <span class="stop-label">{page.title}</span>
              {page.no === cur && (
                <span class="stop-bird">
                  <HudhudResim size={74} />
                </span>
              )}
            </button>
          </>
        );
      })}
    </div>
  );
}

export function Station({ page }: { page: number }) {
  const s = useStore();
  const p = progOf(s, page);
  const info = PAGES.find((x) => x.no === page)!;
  const redo = ayahsOf(info).some((a) => s.redo.includes(a.key));
  useEffect(() => {
    const st = getState();
    if (redo) say('tekrarOku');
    else if (starsOf(st, page) < 3) say('durak');
    else if (waitingApproval(st, page)) say('gorevOnay');
    else setBubble(lineText('gorevTekrar'));
  }, []);
  const tile = (key: 'listen' | 'read' | 'play', ico: string, label: string, color: string) => (
    <button class={`section-tile ${color} ${p[key] ? 'done' : ''}`} onClick={() => go({ name: key, page })}>
      <span class="tile-ico">{ico}</span>
      <span class="tile-label">
        {label}
        {key === 'read' && redo && <small class="tile-redo"> 🔁 tekrar</small>}
      </span>
      {key === 'read' ? (
        // Okuma en zor iş: 3 yıldız (en uzun okumalarda 4)
        <span class="tile-star many" aria-label={`${s.readStars[page] ?? 0} / ${readTarget(page)} yıldız`}>
          {Array.from({ length: readTarget(page) }, (_, i) => (
            <i class={i < (s.readStars[page] ?? 0) ? 'on' : ''}>{i < (s.readStars[page] ?? 0) ? '⭐' : '☆'}</i>
          ))}
        </span>
      ) : (
        <span class="tile-star">{p[key] ? '⭐' : '☆'}</span>
      )}
    </button>
  );
  return (
    <Screen class="station">
      <TopBar back={{ name: 'home' }} title={`${page}. durak · ${info.title}`} />
      <Guide />
      {info.parts > 1 && (
        <div class="part-bar" aria-label={`Sayfa ${info.mp}, ${info.parts} parçanın ${info.part}. parçası`}>
          <span>📖 Sayfa {info.mp}</span>
          {Array.from({ length: info.parts }, (_, i) => (
            <i class={i + 1 < info.part ? 'past' : i + 1 === info.part ? 'now' : ''} />
          ))}
          <span>
            {info.part}/{info.parts}
          </span>
        </div>
      )}
      <div class="tiles">
        {tile('listen', '🎧', 'Dinle', 'c1')}
        {tile('read', '🎙️', 'Oku', 'c2')}
        {tile('play', '🎮', 'Oyna', 'c3')}
      </div>
      <div class="station-stars">
        <Stars n={starsOf(s, page)} big />
      </div>
    </Screen>
  );
}
