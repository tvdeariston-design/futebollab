import type { Team } from '../../core/simulation/types';

export function TeamCrest({
  team,
  size = 44,
  className = '',
}: {
  team: Pick<Team, 'shortName' | 'primaryColor' | 'secondaryColor'> | undefined;
  size?: number;
  className?: string;
}) {
  const primary = team?.primaryColor ?? '#39ff88';
  const secondary = team?.secondaryColor ?? '#0c1b14';
  const label = team?.shortName?.slice(0, 3) ?? 'FL';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      className={`shrink-0 drop-shadow-[0_3px_10px_rgba(0,0,0,0.45)] ${className}`}
    >
      <defs>
        <linearGradient id={`crest-${label}-${size}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={primary} stopOpacity="0.95" />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
      </defs>
      <path
        d="M32 3 56 10v22c0 15-10 25-24 29C18 57 8 47 8 32V10L32 3Z"
        fill={`url(#crest-${label}-${size})`}
        stroke={primary}
        strokeWidth="2.5"
      />
      <path
        d="M32 8 51 14v18c0 12-8 20-19 24-11-4-19-12-19-24V14L32 8Z"
        fill={secondary}
        fillOpacity="0.55"
      />
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fontSize={label.length > 2 ? '16' : '20'}
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
        fill="#ffffff"
        stroke={primary}
        strokeWidth="0.5"
      >
        {label}
      </text>
    </svg>
  );
}
