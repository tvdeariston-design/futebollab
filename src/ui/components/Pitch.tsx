import { useMemo } from 'react';
import type { Formation, MatchEvent, Team } from '../../core/simulation/types';

const FORMATION_COORDS: Record<Formation, [number, number][]> = {
  '4-3-3': [[7, 32], [20, 12], [20, 25], [20, 39], [20, 52], [37, 14], [37, 32], [37, 50], [50, 10], [50, 32], [50, 54]],
  '4-4-2': [[7, 32], [20, 12], [20, 25], [20, 39], [20, 52], [38, 12], [38, 25], [38, 39], [38, 52], [52, 24], [52, 40]],
  '4-2-3-1': [[7, 32], [20, 12], [20, 25], [20, 39], [20, 52], [35, 24], [35, 40], [48, 12], [48, 32], [48, 52], [56, 32]],
  '3-5-2': [[7, 32], [20, 18], [20, 32], [20, 46], [38, 8], [38, 22], [38, 32], [38, 42], [38, 56], [52, 24], [52, 40]],
  '5-3-2': [[7, 32], [18, 8], [18, 20], [18, 32], [18, 44], [18, 56], [36, 16], [36, 32], [36, 48], [52, 24], [52, 40]],
  '4-1-4-1': [[7, 32], [19, 12], [19, 25], [19, 39], [19, 52], [31, 32], [44, 10], [44, 25], [44, 39], [44, 54], [56, 32]],
};

export function Pitch({
  home,
  away,
  lastEvent,
  possessionHome,
  live = false,
}: {
  home: Team | undefined;
  away: Team | undefined;
  lastEvent?: MatchEvent;
  possessionHome: number;
  live?: boolean;
}) {
  const homeDots = useMemo(() => FORMATION_COORDS[home?.formation ?? '4-3-3'] ?? FORMATION_COORDS['4-3-3']!, [home?.formation]);
  const awayDots = useMemo(() => FORMATION_COORDS[away?.formation ?? '4-4-2'] ?? FORMATION_COORDS['4-4-2']!, [away?.formation]);
  const homePlayers = home?.players.slice(0, 11) ?? [];
  const awayPlayers = away?.players.slice(0, 11) ?? [];
  const hasBall = lastEvent?.pitchX !== undefined && lastEvent?.pitchY !== undefined;
  const ballX = ((lastEvent?.pitchX ?? 50) / 100) * 100;
  const ballY = ((lastEvent?.pitchY ?? 50) / 100) * 64;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-[#0a1a12]">
      <svg viewBox="0 0 100 64" className="pitch-stripes block w-full" role="img" aria-label="Campo de futebol com formações e bola">
        <rect x="1" y="1" width="98" height="62" rx="1" fill="none" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />
        <line x1="50" y1="1" x2="50" y2="63" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />
        <circle cx="50" cy="32" r="9" fill="none" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />
        <circle cx="50" cy="32" r="0.7" fill="rgba(57,255,136,0.6)" />
        <rect x="1" y="14" width="14" height="36" fill="none" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />
        <rect x="1" y="23" width="5" height="18" fill="none" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />
        <rect x="85" y="14" width="14" height="36" fill="none" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />
        <rect x="94" y="23" width="5" height="18" fill="none" stroke="rgba(57,255,136,0.35)" strokeWidth="0.5" />

        {awayDots.map(([x, y], index) => {
          const player = awayPlayers[index];
          return (
            <g key={`a-${index}`}>
              <circle cx={100 - x} cy={y} r="1.9" fill={away?.primaryColor ?? '#38bdf8'} stroke="#06120d" strokeWidth="0.5" />
              <text x={100 - x} y={y + 0.7} textAnchor="middle" fontSize="1.7" fontWeight="800" fill="#06120d">
                {player?.number ?? index + 1}
              </text>
            </g>
          );
        })}

        {homeDots.map(([x, y], index) => {
          const player = homePlayers[index];
          return (
            <g key={`h-${index}`}>
              <circle cx={x} cy={y} r="1.9" fill={home?.primaryColor ?? '#39ff88'} stroke="#06120d" strokeWidth="0.5" />
              <text x={x} y={y + 0.7} textAnchor="middle" fontSize="1.7" fontWeight="800" fill="#06120d">
                {player?.number ?? index + 1}
              </text>
            </g>
          );
        })}

        {hasBall && (
          <g className={live ? 'animate-ball-pulse' : ''}>
            <circle cx={ballX} cy={ballY} r="3.4" fill="rgba(57,255,136,0.22)" />
            <circle
              cx={ballX}
              cy={ballY}
              r="1.5"
              fill={lastEvent?.goal ? '#39ff88' : '#ffffff'}
              stroke="#070b0a"
              strokeWidth="0.4"
            />
          </g>
        )}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: home?.primaryColor ?? '#39ff88' }} />
            {home?.formation ?? '4-3-3'} · {home?.shortName ?? 'CASA'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: away?.primaryColor ?? '#38bdf8' }} />
            {away?.formation ?? '4-4-2'} · {away?.shortName ?? 'FORA'}
          </span>
        </div>
        <div className="flex items-center gap-2 font-semibold tabular-nums">
          <span className="text-neon">{possessionHome}%</span>
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-sky-400/60">
            <div className="h-full bg-neon" style={{ width: `${possessionHome}%` }} />
          </div>
          <span className="text-sky-300">{100 - possessionHome}%</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 border-t border-line/60 px-4 py-1.5 text-[10px] text-muted">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-yellow-400" />GR</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-400" />DEF</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-neon" />MED</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-orange-500" />AVA</span>
      </div>
    </div>
  );
}
