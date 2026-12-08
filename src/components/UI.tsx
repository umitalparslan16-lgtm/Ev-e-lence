import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { HudhudResim } from './HudhudResim';
import { useBubble, say, hush, lineText, balonuSoyle, type LineId } from '../lib/voice';
import { useStore, go, pendingStops, type Route } from '../lib/store';
import { bekleyenler } from '../lib/ezber';
import { sfx, stopAll, efekt } from '../lib/audio';

/** Hüdhüd ve konuşma balonu. Kuşa dokununca öter (HudhudResim); balona dokununca balondaki cümleyi söyler
 * (oyunda onTap: soruyu tekrarlar). */
export function Guide({ onTap }: { onTap?: () => void }) {
  const { bubble, speaking } = useBubble();
  return (
    <div class="guide">
      <span class="guide-bird">
        <HudhudResim size={120} talking={speaking} />
      </span>
      {bubble && (
        <button class="bubble" onClick={() => (onTap ? onTap() : balonuSoyle())} aria-label="Yazıyı dinle">
          {bubble}
        </button>
      )}
    </div>
  );
}

export function TopBar({ back, title, parent }: { back?: Route; title?: string; parent?: boolean }) {
  const s = useStore();
  return (
    <header class="topbar">
      {back ? (
        <button
          class="icon-btn"
          aria-label="Geri"
          onClick={() => {
            stopAll();
            go(back);
          }}
        >
          ⬅️
        </button>
      ) : parent ? (
        <button class="icon-btn" aria-label="Ebeveyn köşesi" onClick={() => go({ name: 'parent' })}>
          👪
          {pendingStops(s).length + bekleyenler(s).length > 0 && <span class="badge">{pendingStops(s).length + bekleyenler(s).length}</span>}
        </button>
      ) : (
        <span class="icon-spacer" />
      )}
      {title && <div class="topbar-title">{title}</div>}
      <div class="wallet">
        <span class="chip">⭐ {s.seeds}</span>
        <span class="chip gold">🌟 {s.gold}</span>
      </div>
    </header>
  );
}

export function Stars({ n, of = 3, big = false }: { n: number; of?: number; big?: boolean }) {
  return (
    <span class={`stars ${big ? 'big' : ''}`} aria-label={`${n} yıldız`}>
      {Array.from({ length: of }, (_, i) => (
        <span class={i < n ? 'on' : 'off'}>★</span>
      ))}
    </span>
  );
}

/** Kutlama ekranı: büyük yıldız + Hüdhüd cümlesi. */
export function Celebrate({
  line,
  extra,
  icon = '⭐',
  onDone,
  again,
}: {
  line: LineId;
  extra?: LineId;
  icon?: string;
  onDone: () => void;
  again?: () => void;
}) {
  const { speaking } = useBubble();
  // Hüdhüd sevinir: hemen havalanır, yıldız sesinden sonra kanat pırpırıyla neşeli ötüş serisi, sonra konuşur.
  // Konuşma bitene kadar havada kalır (inip yeniden kalkmasın diye sevinc konuşma sonuna kadar sürer).
  const [sevinc, setSevinc] = useState(true);
  useEffect(() => {
    let canli = true;
    hush(); // önceki cümle (ör. açılış selamı) kesilsin: sevinç sesi konuşmanın üstüne binmez
    sfx.star();
    (async () => {
      await new Promise((r) => setTimeout(r, 500));
      if (!canli) return;
      await Promise.all([efekt('neseli'), efekt('kanat')]);
      if (!canli) return;
      await say(line);
      if (canli && extra) await say(extra);
      if (canli) setSevinc(false);
    })();
    return () => void (canli = false);
  }, []);
  return (
    <div class="overlay">
      <div class="celebrate">
        <div class="confetti">
          {Array.from({ length: 18 }, (_, i) => (
            <i style={{ '--i': i } as any} />
          ))}
        </div>
        <div class={`big-star ${[...icon].length > 1 ? 'many' : ''}`}>{icon}</div>
        <HudhudResim size={150} talking={speaking} flying={speaking || sevinc} />
        <p class="rest-text">{lineText(line)}</p>
        {again && (
          <button class="btn primary big" onClick={again}>
            Yeniden oyna 🔄
          </button>
        )}
        <button class={`btn big ${again ? '' : 'primary'}`} onClick={onDone}>
          {again ? 'Durağa dön ⬅️' : 'Devam ➡️'}
        </button>
      </div>
    </div>
  );
}

export function Screen({ children, class: cls = '' }: { children: ComponentChildren; class?: string }) {
  return <div class={`screen ${cls}`}>{children}</div>;
}
