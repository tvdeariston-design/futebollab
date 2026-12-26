import { Trophy } from 'lucide-react';
import type { StandingRow } from '../../core/simulation/competition';
import type { Team } from '../../core/simulation/types';
import { TeamCrest } from './TeamCrest';

const FORM_TONE: Record<'V' | 'E' | 'D', string> = {
  V: 'bg-neon/20 text-neon',
  E: 'bg-amber-400/15 text-amber-300',
  D: 'bg-red-500/15 text-red-300',
};

export function StandingsTable({
  standings,
  teams,
  championTeamId,
}: {
  standings: readonly StandingRow[];
  teams: readonly Team[];
  championTeamId?: string;
}) {
  const byId = new Map(teams.map((team) => [team.id, team]));

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-panel/80">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead className="border-b border-line bg-panel-2/70 text-[10px] uppercase tracking-wider text-muted">
          <tr>
            <th className="px-3 py-3">#</th>
            <th className="px-2 py-3">Equipa</th>
            <th className="px-2 py-3 text-center">J</th>
            <th className="px-2 py-3 text-center">V</th>
            <th className="px-2 py-3 text-center">E</th>
            <th className="px-2 py-3 text-center">D</th>
            <th className="px-2 py-3 text-center">GM</th>
            <th className="px-2 py-3 text-center">GS</th>
            <th className="px-2 py-3 text-center">DG</th>
            <th className="px-2 py-3 text-center">Forma</th>
            <th className="px-3 py-3 text-center">Pts</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((row, index) => {
            const team = byId.get(row.teamId);
            const isChampion = championTeamId === row.teamId;
            return (
              <tr
                key={row.teamId}
                className={`border-b border-line/50 transition hover:bg-panel-2/60 ${isChampion ? 'bg-neon/5' : ''}`}
              >
                <td className="px-3 py-2.5 font-bold tabular-nums">
                  <span className={index < 4 ? 'text-neon' : 'text-muted'}>
                    {isChampion ? <Trophy size={14} className="text-amber-300" /> : index + 1}
                  </span>
                </td>
                <td className="px-2 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <TeamCrest team={team} size={26} />
                    <span className="truncate font-semibold text-slate-100">{team?.name ?? 'Equipa removida'}</span>
                  </div>
                </td>
                <td className="px-2 py-2.5 text-center tabular-nums text-slate-200">{row.played}</td>
                <td className="px-2 py-2.5 text-center tabular-nums text-slate-200">{row.won}</td>
                <td className="px-2 py-2.5 text-center tabular-nums text-slate-200">{row.drawn}</td>
                <td className="px-2 py-2.5 text-center tabular-nums text-slate-200">{row.lost}</td>
                <td className="px-2 py-2.5 text-center tabular-nums text-slate-200">{row.goalsFor}</td>
                <td className="px-2 py-2.5 text-center tabular-nums text-slate-200">{row.goalsAgainst}</td>
                <td className={`px-2 py-2.5 text-center font-semibold tabular-nums ${row.goalDifference > 0 ? 'text-neon' : row.goalDifference < 0 ? 'text-red-300' : 'text-muted'}`}>
                  {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                </td>
                <td className="px-2 py-2.5">
                  <div className="flex justify-center gap-1">
                    {row.form.length === 0 && <span className="text-muted">—</span>}
                    {row.form.map((result, indexForm) => (
                      <span
                        key={`${row.teamId}-${indexForm}`}
                        className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${FORM_TONE[result]}`}
                      >
                        {result}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center text-sm font-black tabular-nums text-white">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
