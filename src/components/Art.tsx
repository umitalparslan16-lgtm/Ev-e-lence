// Uygulamanın kendi çizimleri: kedi yavrusu. (Hüdhüd: components/HudhudResim.tsx)

export function Kitten({ size = 110, happy = false }: { size?: number; happy?: boolean }) {
  return (
    <svg class={`kitten ${happy ? 'happy' : ''}`} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Kedi yavrusu">
      <path class="k-tail" d="M70 82 Q92 80 90 60 Q89 50 82 52" stroke="#f0a65e" stroke-width="7" fill="none" stroke-linecap="round" />
      <ellipse cx="50" cy="74" rx="24" ry="20" fill="#f4b26a" />
      <ellipse cx="50" cy="80" rx="13" ry="11" fill="#fde3c3" />
      <ellipse cx="38" cy="92" rx="7" ry="4.5" fill="#f4b26a" />
      <ellipse cx="62" cy="92" rx="7" ry="4.5" fill="#f4b26a" />
      <path d="M30 30 L28 8 L46 22 Z" fill="#f4b26a" />
      <path d="M70 30 L72 8 L54 22 Z" fill="#f4b26a" />
      <path d="M32 26 L31 14 L41 22 Z" fill="#f7a8a8" />
      <path d="M68 26 L69 14 L59 22 Z" fill="#f7a8a8" />
      <circle cx="50" cy="40" r="23" fill="#f4b26a" />
      <path d="M44 19 q2 6 0 10 M50 18 v10 M56 19 q-2 6 0 10" stroke="#e08a3c" stroke-width="2.4" fill="none" stroke-linecap="round" />
      <g class="k-eyes">
        <ellipse cx="41" cy="40" rx="4.5" ry="5.5" fill="#2a2a2a" />
        <ellipse cx="59" cy="40" rx="4.5" ry="5.5" fill="#2a2a2a" />
        <circle cx="39.6" cy="38" r="1.6" fill="#fff" />
        <circle cx="57.6" cy="38" r="1.6" fill="#fff" />
      </g>
      <path class="k-happy-eyes" d="M36 41 q5 -6 10 0 M54 41 q5 -6 10 0" stroke="#2a2a2a" stroke-width="2.6" fill="none" stroke-linecap="round" />
      <circle cx="35" cy="48" r="3.5" fill="#f58f8f" opacity=".5" />
      <circle cx="65" cy="48" r="3.5" fill="#f58f8f" opacity=".5" />
      <path d="M47.5 46 h5 l-2.5 3 Z" fill="#e77" />
      <path d="M45 51 q2.5 3 5 0 q2.5 3 5 0" stroke="#7a4a3a" stroke-width="1.6" fill="none" stroke-linecap="round" />
      <path d="M30 46 l-12 -2 M30 50 l-12 2 M70 46 l12 -2 M70 50 l12 2" stroke="#b88" stroke-width="1.2" stroke-linecap="round" />
    </svg>
  );
}
