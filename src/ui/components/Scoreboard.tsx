import { Clock, Trophy } from 'lucide-react';
import type { MatchResult, Team } from '../../core/simulation/types';
import { TeamCrest } from './TeamCrest';

export function Scoreboard({
  home,
  away,
  match,
  clock = "90'",
  compact = false,
}: {
  home: Team | undefined;
  away: Team | undefined;
  match: MatchResult;
  clock?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-neon/25 bg-gradient-to-b from-panel-2 to-panel p-4 sm:p-6 ${compact ? '' : 'glow-neon'}`}
    >
      <div className="pointer-events-none absolute -top-14 left-1/2 h-32 w-64 -translate-x-1/2 rounded-full bg-neon/10 blur-3xl" />
      <div className="relative flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
          <TeamCrest team={home} size={compact ? 40 : 60} />
          <div className="w-full truncate text-xs font-bold text-slate-100 sm:text-sm">{home?.name ?? 'Equipa casa'}</div>
          {home && <div className="text-[10px] uppercase tracking-wider text-muted">{home.formation} · {home.tactic}</div>}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1">
          <span className="rounded-full border border-neon/30 bg-neon/10 px-3 py-1 text-[11px] font-bold text-neon">
            {match.stage ?? (match.competitionName ? match.competitionName : 'Amigável')}
          </span>
          <div className="flex items-center gap-2 sm:gap-4">
            <span
              key={`h-${match.homeScore}`}
              className="animate-score-pop text-4xl font-black tabular-nums text-white text-glow sm:text-6xl"
            >
              {match.homeScore}
            </span>
            <span className="text-xl font-light text-muted">-</span>
            <span
              key={`a-${match.awayScore}`}
              className="animate-score-pop text-4xl font-black tabular-nums text-white text-glow sm:text-6xl"
            >
              {match.awayScore}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neon">
            <Clock size={13} />
            <span className="tabular-nums">{clock}</span>
          </div>
          {match.homePenalties !== undefined && match.awayPenalties !== undefined && (
            <div className="text-[11px] text-amber-300">
              Penáltis {match.homePenalties}–{match.awayPenalties}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
          <TeamCrest team={away} size={compact ? 40 : 60} />
          <div className="w-full truncate text-xs font-bold text-slate-100 sm:text-sm">{away?.name ?? 'Equipa visitante'}</div>
          {away && <div className="text-[10px] uppercase tracking-wider text-muted">{away.formation} · {away.tactic}</div>}
        </div>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-line/70 pt-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <Trophy size={12} className="text-neon" />
          Homem do Jogo: <strong className="text-slate-200">{match.manOfTheMatch.playerName}</strong>
          <span className="text-neon">({match.manOfTheMatch.rating.toFixed(1)})</span>
        </span>
        <span>{match.attendance.toLocaleString('pt-PT')} espectadores</span>
      </div>
    </div>
  );
}
