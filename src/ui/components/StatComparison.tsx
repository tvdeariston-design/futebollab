import { Activity, CornerDownRight, Shield, Target } from 'lucide-react';
import type { MatchStats, SideStats } from '../../core/simulation/types';

interface StatRow {
  label: string;
  home: number;
  away: number;
  decimals?: number;
  icon?: 'target' | 'shield' | 'activity' | 'corner';
}

function StatLine({ row }: { row: StatRow }) {
  const total = row.home + row.away;
  const homePct = total === 0 ? 50 : (row.home / total) * 100;
  const format = (value: number) => (row.decimals ? value.toFixed(row.decimals) : String(Math.round(value)));

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      <span className="text-right text-sm font-bold tabular-nums text-slate-100">{format(row.home)}</span>
      <div className="flex w-28 flex-col items-center gap-1 sm:w-44">
        <span className="flex items-center gap-1 text-[11px] font-medium text-muted">
          {row.icon === 'target' && <Target size={12} className="text-neon" />}
          {row.icon === 'shield' && <Shield size={12} className="text-neon" />}
          {row.icon === 'activity' && <Activity size={12} className="text-neon" />}
          {row.icon === 'corner' && <CornerDownRight size={12} className="text-neon" />}
          {row.label}
        </span>
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-sky-400/35">
          <div className="h-full rounded-l-full bg-neon transition-all duration-500" style={{ width: `${homePct}%` }} />
        </div>
      </div>
      <span className="text-left text-sm font-bold tabular-nums text-slate-100">{format(row.away)}</span>
    </div>
  );
}

function rowsFor(home: SideStats, away: SideStats): StatRow[] {
  return [
    { label: 'Posse (%)', home: home.possession, away: away.possession, icon: 'activity' },
    { label: 'xG', home: home.xG, away: away.xG, decimals: 2, icon: 'target' },
    { label: 'Remates', home: home.shots, away: away.shots, icon: 'target' },
    { label: 'À baliza', home: home.shotsOnTarget, away: away.shotsOnTarget, icon: 'target' },
    { label: 'Cantos', home: home.corners, away: away.corners, icon: 'corner' },
    { label: 'Faltas', home: home.fouls, away: away.fouls, icon: 'shield' },
    { label: 'Amarelos', home: home.yellowCards, away: away.yellowCards },
    { label: 'Vermelhos', home: home.redCards, away: away.redCards },
    { label: 'Penáltis', home: home.penalties, away: away.penalties },
    { label: 'Passes', home: home.passes, away: away.passes, icon: 'activity' },
    { label: 'Passes certos', home: home.passesCompleted, away: away.passesCompleted, icon: 'activity' },
  ];
}

export function StatComparison({ stats, compact = false }: { stats: MatchStats; compact?: boolean }) {
  const rows = compact ? rowsFor(stats.home, stats.away).slice(0, 7) : rowsFor(stats.home, stats.away);

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-line bg-panel/80 p-4">
      {rows.map((row) => (
        <StatLine key={row.label} row={row} />
      ))}
    </div>
  );
}
