import { useEffect, useRef, useState } from 'preact/hooks';
import { pageByNo, playable, ayahsOf, type AyahItem } from '../lib/data';
import { useStore, update, award, markHeard, progOf, getState, type AwardResult, doneLineFor } from '../lib/store';
import { audioUrls, main, playThrough, playWord, stopAll } from '../lib/audio';
import { say } from '../lib/voice';
import { kariBitis } from '../lib/kari';
import { Mushaf } from '../components/Mushaf';
import { Celebrate, Guide, TopBar, Screen } from '../components/UI';

export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: any;
    (navigator as any).wakeLock.request('screen').then((l: any) => (lock = l)).catch(() => {});
    return () => lock?.release?.();
  }, [on]);
}

/** Kelime takibi: on = şu an okunan kelime (-1: hoca duraksıyor), reached = okunmuş kelime sayısı. */
export type WordPos = { on: number; reached: number };
export const NO_WORD: WordPos = { on: -1, reached: 0 };

/** Kelime zamanlaması olan kâri (Minşâvî'nin çocuklu kaydında kelime zamanı verisi yok). */
export const hasWordTiming = () => getState().settings.reciter === 'husary';

/**
 * Bir ayeti çalar ve okunan kelimeyi bildirir. Kâri ayeti bitirdiyse true döner (sonrasında durdurulsa da).
 * onKari: kâri ayeti okumayı bitirdi (kayıtta ardından tekrar için bekleme ya da çocukların tekrarı gelir).
 * kariyeKadar: kâri bitince kuyruğu çalmadan dur.
 */
export async function playAyah(
  item: AyahItem,
  onWord: (p: WordPos) => void,
  { onKari, kariyeKadar = false }: { onKari?: () => void; kariyeKadar?: boolean } = {}
): Promise<boolean> {
  const st = getState().settings;
  const timed = hasWordTiming();
  const bitis = kariBitis(st.reciter, item);
  let kari = false;
  const kariBitti = () => {
    if (kari || bitis === null || !main.src.endsWith(`${item.audio}.mp3`) || main.currentTime * 1000 < bitis) return;
    kari = true;
    if (kariyeKadar) main.pause();
    onKari?.();
  };
  let raf = 0;
  let last = '';
  const tick = () => {
    kariBitti();
    if (timed) {
      const ms = main.currentTime * 1000;
      let on = -1;
      let reached = 0;
      item.words.forEach((w, i) => {
        if (w.tm && ms >= w.tm[0] - 60) {
          reached = i + 1;
          if (ms <= w.tm[1] + 250) on = i;
        }
      });
      const key = `${on}|${reached}`;
      if (key !== last) {
        last = key;
        onWord({ on, reached });
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  main.addEventListener('timeupdate', kariBitti); // ekran kapalıyken kareler çizilmez, bu yine çalışır
  const full = await playThrough(main, audioUrls(st.reciter, item.audio), st.slow ? 0.8 : 1);
  main.removeEventListener('timeupdate', kariBitti);
  cancelAnimationFrame(raf);
  onWord(NO_WORD);
  if (full && !kari) {
    kari = true;
    onKari?.();
  }
  return kari;
}

/** Minşâvî seçiliyken: kelime takibi için Husarî'ye geçme önerisi. */
export function TimingNote() {
  const s = useStore();
  if (s.settings.reciter === 'husary') return null;
  return (
    <div class="timing-note">
      <span>Kelime kelime renklenme Husarî sesinde çalışır.</span>
      <button class="btn small" onClick={() => update((d) => void (d.settings.reciter = 'husary'))}>
        Husarî'ye geç
      </button>
    </div>
  );
}

export function Listen({ page }: { page: number }) {
  const s = useStore();
  const pg = pageByNo(page);
  const items = playable(pg);
  const [cur, setCur] = useState<string | null>(null);
  const [word, setWord] = useState<WordPos>(NO_WORD);
  const [playing, setPlaying] = useState(false);
  const [win, setWin] = useState<AwardResult | null>(null);
  const runId = useRef(0);
  const sessionHeard = useRef(new Set<string>());
  useWakeLock(playing);

  useEffect(() => {
    say('dinleBasla');
    return () => {
      runId.current++;
      stopAll();
    };
  }, []);

  // Çalan kelimeyi ekranın ortasında tut
  useEffect(() => {
    const el = document.querySelector('.ayah.playing .w.on') ?? document.querySelector('.ayah.playing');
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [cur, word.on]);

  const keys = ayahsOf(pg).map((a) => a.key);
  /** Dinle görevi ilk kez tamam: bütün ayetler (bir ya da birkaç girişte) dinlendi. */
  const ilkKezBitti = () => {
    const p = progOf(getState(), page);
    return !p.listen && keys.every((k) => p.heard.includes(k));
  };

  function checkDone() {
    const again = keys.every((k) => sessionHeard.current.has(k));
    if (ilkKezBitti() || again) {
      const r = award(page, 'listen');
      sessionHeard.current.clear();
      if (r.kind === 'new') setWin(r);
      else if (r.kind === 'repeat') say('tekrar');
    }
  }

  /** Çalmayı bitir (kuyruk dahil) ve görevin tamamlanıp tamamlanmadığına bak. */
  function bitir(my: number) {
    if (my !== runId.current) return;
    runId.current++;
    stopAll();
    setPlaying(false);
    setCur(null);
    setWord(NO_WORD);
    checkDone();
  }

  async function playFrom(startKey: string) {
    const my = ++runId.current;
    stopAll();
    setPlaying(true);
    const start = Math.max(0, items.findIndex((i) => i.key === startKey));
    // Görev bütün ayetleri ister: ilk dinleyişte baştan atlanmış (hiç dinlenmemiş) ayetler sonda çalınır
    const p = progOf(getState(), page);
    const atlanan = p.listen ? [] : items.slice(0, start).filter((it) => it.type === 'ayah' && !p.heard.includes(it.key));
    const sira = [...items.slice(start), ...atlanan];
    for (let k = 0; k < sira.length; k++) {
      if (my !== runId.current) return;
      const it = sira[k];
      setCur(it.key);
      const sonAyet = k === sira.length - 1;
      // Ayet, kâri okumayı bitirdiği anda dinlenmiş sayılır (ardından gelen bekleme/çocukların tekrarı sırasında
      // kelimeye dokunsa ya da çıksa da). Görev o anda bittiyse beklemeden kutlanır.
      const kari = await playAyah(it, (w) => my === runId.current && setWord(w), {
        kariyeKadar: sonAyet,
        onKari: () => {
          if (my !== runId.current || it.type !== 'ayah') return;
          markHeard(page, it.key);
          sessionHeard.current.add(it.key);
          if (ilkKezBitti()) bitir(my);
        },
      });
      if (my !== runId.current) return;
      if (!kari) break;
    }
    bitir(my);
  }

  function stop() {
    runId.current++;
    stopAll();
    setPlaying(false);
    setWord(NO_WORD);
  }

  async function tapWord(it: AyahItem, i: number) {
    stop();
    setCur(it.key);
    setWord({ on: i, reached: 0 });
    await playWord(it.words[i].wbw);
    setWord((w) => (w.on === i ? NO_WORD : w));
  }

  const heard = progOf(s, page).heard;

  return (
    <Screen class="listen">
      <TopBar back={{ name: 'station', page }} title="🎧 Dinle" />
      <Guide />
      <div class="controls">
        <button
          class={`btn round huge ${playing ? 'pause' : 'play'}`}
          onClick={() => (playing ? stop() : playFrom(cur ?? items[0].key))}
          aria-label={playing ? 'Durdur' : 'Dinle'}
        >
          {playing ? '⏸️' : '▶️'}
        </button>
        <button
          class={`btn toggle ${s.settings.slow ? 'on' : ''}`}
          onClick={() => update((d) => void (d.settings.slow = !d.settings.slow))}
          aria-label="Yavaş"
        >
          {s.settings.slow ? '🐢 Yavaş' : '🐇 Normal'}
        </button>
        <button
          class={`btn toggle ${s.settings.help ? 'on' : ''}`}
          onClick={() => update((d) => void (d.settings.help = !d.settings.help))}
          aria-label="Şedde ve cezim renkleri"
        >
          🎨
        </button>
      </div>
      <div class="mushaf-wrap" style={{ fontSize: `${2.1 * s.settings.fontScale}rem` }}>
        <Mushaf
          page={pg}
          help={s.settings.help}
          activeKey={cur}
          activeWord={word.on}
          reached={word.reached}
          doneKeys={heard}
          onWord={tapWord}
          onAyah={(it) => playFrom(it.key)}
        />
      </div>
      <TimingNote />
      <p class="hint">Kelimeye dokun: okunuşunu duy. Ayet numarasına dokun: oradan başla.</p>
      {win && (
        <Celebrate
          line="dinleBitti"
          extra={win.pageDone ? doneLineFor(page) : undefined}
          onDone={() => setWin(null)}
        />
      )}
    </Screen>
  );
}
