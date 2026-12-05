import { useEffect, useRef, useState } from 'preact/hooks';
import { pageByNo, ayahsOf, arNum, type AyahItem } from '../lib/data';
import { useStore, update, awardAyah, completeRead, repeatRead, progOf, getState, type AwardResult, doneLineFor, clearRedo } from '../lib/store';
import { sfx, stopAll, playWord, wordEl } from '../lib/audio';
import { Recorder, saveRec, loadRec, recKey, listRecKeys, playBlob, stopBlob } from '../lib/recorder';
import { say, setBubble } from '../lib/voice';
import { Mushaf } from '../components/Mushaf';
import { Celebrate, Guide, TopBar, Screen } from '../components/UI';
import { playAyah, useWakeLock, NO_WORD, TimingNote, type WordPos } from './Listen';

/** Bir ayet için en uzun kayıt süresi (sn): heceleyerek okuyan çocuğa yetsin. Kelime başına 12 sn + 60, 3-8 dk arası. */
export const recLimit = (a: AyahItem) => Math.min(480, Math.max(180, 60 + a.words.length * 12));

const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

export function Read({ page }: { page: number }) {
  const s = useStore();
  const pg = pageByNo(page);
  const ayahs = ayahsOf(pg);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [mode, setMode] = useState<'idle' | 'model' | 'mine'>('idle');
  const [word, setWord] = useState<WordPos>(NO_WORD);
  const [tap, setTap] = useState(-1); // dokunulan kelime
  const [win, setWin] = useState<(AwardResult & { gain: number }) | null>(null);
  const [pop, setPop] = useState({ n: 0, gain: 0 }); // "+1 ⭐" uçuşu (her yıldızda yeniden başlar)
  const rec = useRef(new Recorder());
  const session = useRef(new Set<string>()); // bu girişte okunan ayetler (tekrar yıldızı için)
  const cur = ayahs[idx];
  useWakeLock(recording);

  useEffect(() => {
    // Ebeveyn "tekrar okusun" dediyse o ayetten başla
    const r = ayahs.findIndex((a) => getState().redo.includes(a.key));
    if (r >= 0) {
      setIdx(r);
      say('tekrarOku');
    } else say('okuBasla');
    listRecKeys('rec:').then((ks) => setDone(new Set(ks.map((k) => k.slice(4)))));
    return () => {
      rec.current.cancel();
      stopBlob();
      stopAll();
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    setSecs(0);
    const t = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  function stopPlayback() {
    stopAll();
    stopBlob();
    setMode('idle');
    setWord(NO_WORD);
    setTap(-1);
  }

  /** Takıldığı kelimeye dokununca okunuşu çalar; kayıt sürerken de çalışır (kayıt durmaz). */
  async function tapWord(_it: AyahItem, i: number) {
    if (mode !== 'idle') {
      stopAll();
      stopBlob();
      setMode('idle');
      setWord(NO_WORD);
    }
    wordEl.pause();
    setTap(i);
    await playWord(cur.words[i].wbw);
    setTap((t) => (t === i ? -1 : t));
  }

  async function listenModel() {
    stopPlayback();
    setMode('model');
    await playAyah(cur, setWord);
    setMode('idle');
  }

  async function listenMine() {
    stopPlayback();
    const r = await loadRec(recKey(cur.key));
    if (!r) return;
    setMode('mine');
    await playBlob(r.blob);
    setMode('idle');
  }

  async function toggleRec() {
    if (recording) return finishRec();
    stopPlayback();
    if (!Recorder.supported()) {
      setBubble('Bu telefonda ses kaydı açılamadı.');
      return;
    }
    try {
      await rec.current.start(recLimit(cur), () => finishRec());
      sfx.pop();
      setRecording(true);
    } catch {
      setBubble('Mikrofon izni gerekiyor. Annene ya da babana söyle 🙂');
    }
  }

  async function finishRec() {
    const blob = await rec.current.stop();
    setRecording(false);
    if (!blob) return;
    await saveRec(recKey(cur.key), blob);
    clearRedo(cur.key);
    const nd = new Set(done).add(cur.key);
    setDone(nd);
    session.current.add(cur.key);

    // Okuma yıldızları (3, uzun okumada 4) okurken parça parça gelir
    const r = awardAyah(page, cur.key);
    const star = (gain: number) => {
      sfx.star();
      setPop((p) => ({ n: p.n + 1, gain }));
    };
    // Durağın bütün ayetleri okundu: Oku bölümü tamam
    if (ayahs.every((a) => nd.has(a.key)) && !progOf(getState(), page).read) {
      session.current.clear();
      if (r.gain) star(r.gain);
      else sfx.correct();
      return setWin({ kind: 'new', pageDone: completeRead(page), gain: r.gain });
    }
    if (r.gain) {
      star(r.gain);
      return say('okuYildiz');
    }
    // Okuması bitmiş durağı baştan sona yeniden okudu: günde bir yıldız
    if (progOf(getState(), page).read && ayahs.every((a) => session.current.has(a.key))) {
      session.current.clear();
      if (repeatRead(page).kind === 'repeat') {
        star(1);
        return say('tekrar');
      }
    }
    sfx.correct();
    await say('okuKayit');
  }

  const go = (d: number) => {
    setTap(-1);
    stopPlayback();
    setIdx((i) => Math.min(ayahs.length - 1, Math.max(0, i + d)));
  };

  return (
    <Screen class="read">
      <TopBar back={{ name: 'station', page }} title="🎙️ Oku" />
      <Guide line="okuBasla" />
      <div class="dots" dir="rtl">
        {ayahs.map((a, i) => (
          <button
            class={`dot ${done.has(a.key) ? 'done' : ''} ${s.approved.includes(a.key) ? 'ok' : ''} ${s.redo.includes(a.key) ? 'redo' : ''} ${i === idx ? 'cur' : ''}`}
            onClick={() => {
              stopPlayback();
              setIdx(i);
            }}
            aria-label={`Ayet ${a.a}`}
          >
            {arNum(a.a)}
          </button>
        ))}
      </div>

      <div class="controls">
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

      <div class={`read-card ${recording ? 'rec' : ''}`} style={{ fontSize: `${2.4 * s.settings.fontScale}rem` }}>
        <Mushaf
          page={pg}
          help={s.settings.help}
          only={cur.key}
          activeKey={mode === 'model' || tap >= 0 ? cur.key : null}
          activeWord={tap >= 0 ? tap : word.on}
          reached={tap >= 0 ? 0 : word.reached}
          onWord={tapWord}
        />
      </div>
      {mode === 'model' && <TimingNote />}
      <p class="hint">Takıldığın kelimeye dokun, okunuşunu duy 👆</p>

      <div class="read-controls">
        <button class="btn round mid" onClick={() => (mode === 'model' ? stopPlayback() : listenModel())} aria-label="Hocayı dinle" disabled={recording}>
          {mode === 'model' ? '⏸️' : '🎧'}
        </button>
        <button class={`btn round huge mic ${recording ? 'on' : ''}`} onClick={toggleRec} aria-label={recording ? 'Kaydı bitir' : 'Kaydet'}>
          {recording ? '⏹️' : '🎙️'}
          {pop.n > 0 && (
            <span class="star-pop" key={pop.n} aria-hidden="true">
              +{pop.gain} ⭐
            </span>
          )}
          {recording && (
            <span class={`rec-secs ${recLimit(cur) - secs <= 20 ? 'ending' : ''}`}>
              {recLimit(cur) - secs <= 20 ? `⏳ ${recLimit(cur) - secs}` : mmss(secs)}
            </span>
          )}
        </button>
        <button
          class="btn round mid"
          onClick={() => (mode === 'mine' ? stopPlayback() : listenMine())}
          disabled={recording || !done.has(cur.key)}
          aria-label="Kendini dinle"
        >
          {mode === 'mine' ? '⏸️' : '👂'}
        </button>
      </div>

      <div class="nav-row">
        <button class="btn" onClick={() => go(-1)} disabled={idx === 0 || recording}>
          ⬅️ Önceki
        </button>
        <button
          class={`btn primary ${done.has(cur.key) && !recording && idx < ayahs.length - 1 ? 'nudge' : ''}`}
          onClick={() => go(1)}
          disabled={idx === ayahs.length - 1 || recording}
        >
          Sonraki ➡️
        </button>
      </div>

      {win && (
        <Celebrate
          line="okuBitti"
          icon={'⭐'.repeat(Math.max(1, win.gain))}
          extra={win.pageDone ? doneLineFor(page) : undefined}
          onDone={() => setWin(null)}
        />
      )}
    </Screen>
  );
}
