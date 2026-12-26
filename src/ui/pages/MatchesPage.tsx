import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import type { MatchResult } from '../../core/simulation/types';
import type { AppController } from '../../app/useAppData';
import { MatchDetail } from '../components/MatchDetail';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { TeamCrest } from '../components/TeamCrest';
import { WatchLiveButton } from '../components/WatchLiveButton';

export function MatchesPage({
  controller,
  selectedMatch,
  onSelectMatch,
}: {
  controller: AppController;
  selectedMatch: MatchResult | null;
  onSelectMatch: (match: MatchResult | null) => void;
}) {
  const { data, actions } = controller;
  const [filter, setFilter] = useState<'todos' | 'competicao' | 'amigavel'>('todos');

  const teamById = useMemo(() => new Map(data.teams.map((team) => [team.id, team])), [data.teams]);
  const filtered = useMemo(() => {
    return data.matches.filter((match) => {
      if (filter === 'competicao') return Boolean(match.competitionId);
      if (filter === 'amigavel') return !match.competitionId;
      return true;
    });
  }, [data.matches, filter]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">Resultados</h1>
          <p className="mt-1 text-sm text-muted">Histórico completo de jogos, estatísticas e xG.</p>
        </div>
        <div className="flex gap-1.5">
          {(['todos', 'competicao', 'amigavel'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold capitalize transition ${filter === option ? 'bg-neon text-ink' : 'bg-panel text-muted hover:text-white'}`}
            >
              {option === 'competicao' ? 'Competições' : option === 'amigavel' ? 'Amigáveis' : 'Todos'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Sem jogos registados" description="Simula um jogo ou uma jornada para preencher o histórico." />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line/60">
            {filtered.map((match) => {
              const home = teamById.get(match.homeTeamId);
              const away = teamById.get(match.awayTeamId);
              return (
                <div key={match.id} className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-panel-2/60 sm:flex-nowrap">
                  <div className="w-24 shrink-0 text-[10px] text-muted">
                    <div className="font-semibold text-slate-300">{match.stage ?? 'Amigável'}</div>
                    <div>{new Date(match.playedAt).toLocaleDateString('pt-PT')}</div>
                  </div>
                  <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                    <span className="truncate text-xs font-bold text-slate-100 sm:text-sm">{home?.name ?? '—'}</span>
                    <TeamCrest team={home} size={30} />
                  </div>
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <span className="rounded-xl border border-neon/25 bg-neon/10 px-3 py-1 text-base font-black tabular-nums text-white">
                      {match.homeScore} - {match.awayScore}
                    </span>
                    {match.homePenalties !== undefined && <span className="text-[10px] text-amber-300">({match.homePenalties}-{match.awayPenalties})</span>}
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <TeamCrest team={away} size={30} />
                    <span className="truncate text-xs font-bold text-slate-100 sm:text-sm">{away?.name ?? '—'}</span>
                  </div>
                  <div className="hidden w-28 shrink-0 flex-col items-end gap-1 text-[10px] text-muted sm:flex">
                    <Badge tone="neon">xG {match.stats.home.xG.toFixed(1)} - {match.stats.away.xG.toFixed(1)}</Badge>
                    <span>{match.stats.home.shots + match.stats.away.shots} remates</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <WatchLiveButton compact match={{ id: match.id, home: home?.name ?? 'Casa', away: away?.name ?? 'Fora', league: match.stage ?? (match.competitionId ? 'Competição' : 'Amigável'), kickoff: match.playedAt }} />
                    <Button size="sm" variant="secondary" onClick={() => onSelectMatch(match)} title="Ver detalhe">
                      <Eye size={14} /> <span className="hidden sm:inline">Detalhe</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <MatchDetail
        match={selectedMatch}
        teams={data.teams}
        onClose={() => onSelectMatch(null)}
        onDelete={(id) => void actions.removeMatch(id)}
      />
    </div>
  );
}
