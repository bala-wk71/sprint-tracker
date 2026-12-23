// Small hand-drawn pieces for the birthday theme: a tree, a cake, a heart.

export function TreeMark({ size = 34 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 34 34">
      <path d="M17 4l9 12h-5l7 9H6l7-9H8z" fill="#2F6B4F" />
      <rect x="15" y="25" width="4" height="5" fill="#8A5A3B" />
      <path d="M17 1l1.2 2.4 2.6.4-1.9 1.8.5 2.6L17 7l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" fill="#E7B85B" />
      <circle cx="13" cy="18" r="1.6" fill="#E8466E" />
      <circle cx="21" cy="21" r="1.6" fill="#E7B85B" />
    </svg>
  );
}

export function Cake() {
  return (
    <svg aria-hidden width="120" height="78" viewBox="0 0 120 78">
      <rect x="20" y="40" width="80" height="34" rx="6" fill="#FFF6EE" />
      <rect x="20" y="40" width="80" height="10" rx="5" fill="#E8466E" />
      <path d="M20 58c10 6 20-6 30 0s20-6 30 0 20-6 20 0" stroke="#E8466E" strokeWidth="3" fill="none" />
      <rect x="36" y="22" width="5" height="18" rx="2" fill="#E7B85B" />
      <rect x="58" y="18" width="5" height="22" rx="2" fill="#2F6B4F" />
      <rect x="80" y="22" width="5" height="18" rx="2" fill="#E7B85B" />
      <path
        className="love-flicker"
        d="M38.5 12c3 4 2 8 0 8s-3-4 0-8zM60.5 8c3 4 2 8 0 8s-3-4 0-8zM82.5 12c3 4 2 8 0 8s-3-4 0-8z"
        fill="#FFB347"
      />
    </svg>
  );
}

export function Heart({ size = 58, beat = false }: { size?: number; beat?: boolean }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size * 0.9}
      viewBox="0 0 24 22"
      className={beat ? "love-beat" : undefined}
    >
      <path d="M12 21s-9-5.6-9-12A5 5 0 0 1 12 6a5 5 0 0 1 9 3c0 6.4-9 12-9 12z" fill="#E8466E" />
      <path d="M7.5 7.5a2.5 2.5 0 0 1 2.5-1.6" stroke="#FFF6EE" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Snow() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 390 260"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-64 w-full opacity-50"
    >
      <g fill="none" stroke="#FFF6EE" strokeWidth="1.2" strokeLinecap="round">
        <path d="M40 30v16M32 38h16M34 32l12 12M46 32L34 44" />
        <path d="M330 70v12M324 76h12M326 72l8 8M334 72l-8 8" />
        <path d="M210 24v10M205 29h10" />
        <path d="M360 190v10M355 195h10" />
        <path d="M18 150v10M13 155h10" />
      </g>
      <g fill="#E8466E">
        <circle cx="120" cy="60" r="2" />
        <circle cx="280" cy="40" r="2.5" />
        <circle cx="250" cy="210" r="2" />
      </g>
      <g fill="#E7B85B">
        <circle cx="90" cy="200" r="2" />
        <circle cx="300" cy="130" r="1.6" />
      </g>
    </svg>
  );
}
