import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { HudhudResim } from './HudhudResim';
import { useBubble, say, lineText, type LineId } from '../lib/voice';
import { useStore, go, pendingStops, type Route } from '../lib/store';
import { sfx, stopAll, otusBitince } from '../lib/audio';

/** Hüdhüd ve konuşma balonu. Kuşa dokununca öter (HudhudResim), sonra son cümleyi tekrar söyler. */
export function Guide({ line, onTap }: { line?: LineId; onTap?: () => void }) {
  const { bubble, speaking } = useBubble();
  return (
    <div class="guide">
      <button class="guide-bird" onClick={() => otusBitince(() => (onTap ? onTap() : line && say(line)))} aria-label="Hüdhüd'ü dinle">
        <HudhudResim size={120} talking={speaking} />
      </button>
      {bubble && <div class="bubble">{bubble}</div>}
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
          {pendingStops(s).length > 0 && <span class="badge">{pendingStops(s).length}</span>}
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
  useEffect(() => {
    sfx.star();
    (async () => {
      await say(line);
      if (extra) await say(extra);
    })();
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
        <HudhudResim size={150} talking={speaking} flying={speaking} />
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
