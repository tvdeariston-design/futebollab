import { useMemo } from 'react';
import { ChevronRight, Flame, Gamepad2, Goal, Layers, Plus, Trophy } from 'lucide-react';
import { calculateStandings } from '../../core/simulation/competition';
import { matchClockText } from '../../core/simulation/engine';
import type { MatchResult, Team } from '../../core/simulation/types';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { StandingsTable } from '../components/StandingsTable';
import { TeamCrest } from '../components/TeamCrest';
import type { AppData } from '../../core/storage/db';
import type { RoutePath } from '../../app/routes';

export function DashboardPage({
  data,
  navigate,
  onOpenMatch,
}: {
  data: AppData;
  navigate: (path: RoutePath) => void;
  onOpenMatch: (match: MatchResult) => void;
}) {
  const teamById = useMemo(() => new Map(data.teams.map((team) => [team.id, team])), [data.teams]);
  const totalGoals = useMemo(
    () => data.matches.reduce((sum, match) => sum + match.homeScore + match.awayScore, 0),
    [data.matches],
  );
  const topScorers = useMemo(() => {
    const counter = new Map<string, { name: string; teamId: string; goals: number }>();
    for (const match of data.matches) {
      for (const event of match.events) {
        if (event.goal !== true || !event.playerName) continue;
        const key = `${event.teamId}:${event.playerName}`;
        const current = counter.get(key);
        if (current) current.goals += 1;
        else counter.set(key, { name: event.playerName, teamId: event.teamId, goals: 1 });
      }
    }
    return [...counter.values()].sort((a, b) => b.goals - a.goals).slice(0, 5);
  }, [data.matches]);

  const activeCompetition = data.competitions[0];
  const competitionFixtures = useMemo(
    () => data.fixtures.filter((fixture) => fixture.competitionId === activeCompetition?.id),
    [data.fixtures, activeCompetition?.id],
  );
  const standings = useMemo(
    () => (activeCompetition ? calculateStandings(activeCompetition.teamIds, competitionFixtures) : []),
    [activeCompetition, competitionFixtures],
  );
  const nextFixtures = useMemo(
    () => competitionFixtures.filter((fixture) => !fixture.played && fixture.homeTeamId && fixture.awayTeamId).slice(0, 4),
    [competitionFixtures],
  );

  const kpis = [
    { label: 'Equipas', value: data.teams.length, icon: Layers, tone: 'text-neon' },
    { label: 'Jogos simulados', value: data.matches.length, icon: Gamepad2, tone: 'text-sky-300' },
    { label: 'Golos registados', value: totalGoals, icon: Goal, tone: 'text-amber-300' },
    { label: 'Competições', value: data.competitions.length, icon: Trophy, tone: 'text-purple-300' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl border border-neon/25 bg-gradient-to-br from-[#10241a] via-panel to-panel p-6 glow-neon sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-neon/15 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <Badge tone="neon">SIMULADOR DE FUTEBOL · OFFLINE-FIRST</Badge>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
              O teu laboratório <span className="text-neon text-glow">de futebol</span>
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Cria equipas, desenha táticas, organiza ligas e taças e simula cada minuto com estatísticas, xG e cronologia realista.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button onClick={() => navigate('/simulador')}>
                <Gamepad2 size={17} /> Simular jogo
              </Button>
              <Button variant="secondary" onClick={() => navigate('/competicoes')}>
                <Plus size={17} /> Criar competição
              </Button>
            </div>
          </div>
          <div className="hidden h-32 w-32 items-center justify-center rounded-full border border-neon/25 bg-neon/5 md:flex">
            <Trophy size={58} className="text-neon/80" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted">{kpi.label}</span>
              <kpi.icon size={17} className={kpi.tone} />
            </div>
            <div className="mt-2 text-3xl font-black tabular-nums text-white">{kpi.value}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Flame size={18} className="text-neon" /> Últimos resultados
            </h2>
            <button type="button" onClick={() => navigate('/resultados')} className="inline-flex items-center gap-1 text-xs font-semibold text-neon hover:underline">
              Ver todos <ChevronRight size={14} />
            </button>
          </div>
          {data.matches.length === 0 ? (
            <EmptyState
              title="Ainda sem jogos"
              description="Simula o primeiro encontro para ver resultados, xG e estatísticas."
              action={<Button size="sm" onClick={() => navigate('/simulador')}>Ir ao simulador</Button>}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {data.matches.slice(0, 6).map((match) => {
                const home: Team | undefined = teamById.get(match.homeTeamId);
                const away: Team | undefined = teamById.get(match.awayTeamId);
                return (
                  <button
                    key={match.id}
                    type="button"
                    onClick={() => onOpenMatch(match)}
                    className="flex items-center gap-3 rounded-xl border border-line/70 bg-ink/45 px-3 py-2.5 text-left transition hover:border-neon/40 hover:bg-panel-2"
                  >
                    <TeamCrest team={home} size={28} />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-100">{home?.shortName ?? '—'}</span>
                    <span className="rounded-lg bg-neon/10 px-2.5 py-1 text-sm font-black tabular-nums text-white">
                      {match.homeScore} - {match.awayScore}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-right text-xs font-semibold text-slate-100">{away?.shortName ?? '—'}</span>
                    <TeamCrest team={away} size={28} />
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Goal size={18} className="text-amber-300" /> Melhores marcadores
            </h2>
          </div>
          {topScorers.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">Os golos aparecerão aqui após as simulações.</p>
          ) : (
            <ol className="flex flex-col gap-2.5">
              {topScorers.map((scorer, index) => (
                <li key={`${scorer.teamId}-${scorer.name}`} className="flex items-center gap-3 rounded-xl border border-line/60 bg-ink/40 px-3 py-2">
                  <span className="w-5 text-center text-xs font-black text-neon">{index + 1}</span>
                  <TeamCrest team={teamById.get(scorer.teamId)} size={24} />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-100">{scorer.name}</span>
                  <Badge tone="neon">{scorer.goals} golos</Badge>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {activeCompetition && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Trophy size={18} className="text-neon" /> {activeCompetition.name}
              </h2>
              <button type="button" onClick={() => navigate('/competicoes')} className="text-xs font-semibold text-neon hover:underline">
                Gerir
              </button>
            </div>
            <StandingsTable standings={standings.slice(0, 8)} teams={data.teams} championTeamId={activeCompetition.championTeamId} />
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 text-base font-bold text-white">Próximos jogos</h2>
            {nextFixtures.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted">Calendário concluído ou sem jogos agendados.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {nextFixtures.map((fixture) => (
                  <div key={fixture.id} className="flex items-center gap-2 rounded-xl border border-line/60 bg-ink/40 px-3 py-2.5 text-xs">
                    <span className="w-14 shrink-0 text-[10px] font-bold uppercase text-muted">{fixture.stage}</span>
                    <span className="min-w-0 flex-1 truncate text-right font-semibold text-slate-100">
                      {teamById.get(fixture.homeTeamId ?? '')?.shortName ?? '—'}
                    </span>
                    <TeamCrest team={teamById.get(fixture.homeTeamId ?? '')} size={22} />
                    <span className="text-[10px] text-neon">vs</span>
                    <TeamCrest team={teamById.get(fixture.awayTeamId ?? '')} size={22} />
                    <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">
                      {teamById.get(fixture.awayTeamId ?? '')?.shortName ?? '—'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {data.matches[0] && (
              <p className="mt-4 text-center text-[11px] text-muted">
                Último jogo registado: {matchClockText(90)} · {data.matches[0].competitionName ?? 'Amigável'}
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
