import { useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Loader2, Plus, Trash2, Trophy } from 'lucide-react';
import {
  calculateStandings,
  generateCupBracket,
  generateRoundRobin,
  getFixtureWinner,
  propagateCupWinners,
  simulateKnockoutMatch,
  type Competition,
  type CompetitionFormat,
  type Fixture,
} from '../../core/simulation/competition';
import { simulateMatch } from '../../core/simulation/engine';
import { uid } from '../../core/simulation/defaults';
import type { MatchResult, Team } from '../../core/simulation/types';
import type { AppController } from '../../app/useAppData';
import { StandingsTable } from '../components/StandingsTable';
import { TeamCrest } from '../components/TeamCrest';
import { Badge, Button, Card, EmptyState, Field, inputClass, Modal } from '../components/Primitives';
import { WatchLiveButton } from '../components/WatchLiveButton';

const FORMAT_LABELS: Record<CompetitionFormat, string> = {
  league: 'Liga / Campeonato',
  cup: 'Taça a eliminar',
  tournament: 'Torneio personalizado',
};

export function CompetitionsPage({ controller }: { controller: AppController }) {
  const { data, actions } = controller;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<CompetitionFormat>('league');
  const [legs, setLegs] = useState<1 | 2>(2);
  const [pickedTeams, setPickedTeams] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const teamById = useMemo(() => new Map(data.teams.map((team) => [team.id, team])), [data.teams]);
  const competition = data.competitions.find((item) => item.id === selectedId) ?? data.competitions[0];
  const fixtures = useMemo(
    () => data.fixtures.filter((fixture) => fixture.competitionId === competition?.id),
    [data.fixtures, competition?.id],
  );
  const standings = useMemo(
    () => (competition ? calculateStandings(competition.teamIds, fixtures) : []),
    [competition, fixtures],
  );

  const toggleTeam = (id: string) => {
    setPickedTeams((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const create = async () => {
    if (name.trim().length < 2) {
      setError('Indica o nome da competição.');
      return;
    }
    if (pickedTeams.length < 2) {
      setError('Seleciona pelo menos 2 equipas.');
      return;
    }
    const newCompetition: Competition = {
      id: uid('comp'),
      name: name.trim(),
      format,
      teamIds: pickedTeams,
      legs: format === 'league' ? legs : 1,
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    const generatedFixtures =
      format === 'league'
        ? generateRoundRobin(pickedTeams, legs)
        : generateCupBracket(pickedTeams, newCompetition.id);
    try {
      await actions.createCompetition(
        newCompetition,
        generatedFixtures.map((fixture) => ({ ...fixture, competitionId: newCompetition.id })),
      );
      setSelectedId(newCompetition.id);
      setOpen(false);
      setName('');
      setPickedTeams([]);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar a competição.');
    }
  };

  const simulateFixtures = async (targets: Fixture[]) => {
    if (!competition || busy) return;
    const allowed = new Set(targets.map((fixture) => fixture.id));
    setBusy(true);
    let currentFixtures = fixtures.map((fixture) => ({ ...fixture }));
    const newMatches: MatchResult[] = [];

    for (let step = 0; step < currentFixtures.length; step += 1) {
      const live = currentFixtures.find(
        (fixture) =>
          allowed.has(fixture.id) &&
          !fixture.played &&
          fixture.homeTeamId !== null &&
          fixture.awayTeamId !== null,
      );
      if (!live || !live.homeTeamId || !live.awayTeamId) break;
      const home: Team | undefined = teamById.get(live.homeTeamId);
      const away: Team | undefined = teamById.get(live.awayTeamId);
      if (!home || !away) break;

      const result =
        competition.format === 'league'
          ? simulateMatch({
              home,
              away,
              competitionId: competition.id,
              competitionName: competition.name,
              round: live.round,
              stage: live.stage,
              playedAt: new Date().toISOString(),
            })
          : simulateKnockoutMatch({
              home,
              away,
              competitionId: competition.id,
              competitionName: competition.name,
              round: live.round,
              stage: live.stage,
              playedAt: new Date().toISOString(),
            });

      newMatches.push(result);
      live.played = true;
      live.matchId = result.id;
      live.homeScore = result.homeScore;
      live.awayScore = result.awayScore;
      live.homePenalties = result.homePenalties;
      live.awayPenalties = result.awayPenalties;

      if (competition.format !== 'league') {
        currentFixtures = propagateCupWinners(currentFixtures);
      }
    }

    let championTeamId = competition.championTeamId;
    let status: Competition['status'] = competition.status;
    const realFixtures = currentFixtures.filter(
      (fixture) => fixture.homeTeamId !== null && fixture.awayTeamId !== null,
    );
    if (realFixtures.every((fixture) => fixture.played)) {
      if (competition.format === 'league') {
        championTeamId = calculateStandings(competition.teamIds, currentFixtures)[0]?.teamId;
      } else {
        const maxRound = Math.max(...realFixtures.map((fixture) => fixture.round));
        championTeamId = getFixtureWinner(realFixtures.find((fixture) => fixture.round === maxRound)!) ?? undefined;
      }
      status = 'finished';
    }

    try {
      await actions.recordCompetitionProgress(newMatches, currentFixtures, {
        ...competition,
        championTeamId,
        status,
      });
    } finally {
      setBusy(false);
    }
  };

  const playableFixtures = useMemo(
    () => fixtures.filter((fixture) => !fixture.played && fixture.homeTeamId !== null && fixture.awayTeamId !== null),
    [fixtures],
  );
  const realFixtures = useMemo(
    () => fixtures.filter((fixture) => fixture.homeTeamId !== null && fixture.awayTeamId !== null),
    [fixtures],
  );
  const nextRound = playableFixtures.length > 0 ? Math.min(...playableFixtures.map((fixture) => fixture.round)) : null;

  const rounds = useMemo(() => [...new Set(fixtures.map((fixture) => fixture.round))].sort((a, b) => a - b), [fixtures]);
  const champion = competition?.championTeamId ? teamById.get(competition.championTeamId) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">Competições</h1>
          <p className="mt-1 text-sm text-muted">Ligas, taças e torneios com calendário e classificação automática.</p>
        </div>
        <Button onClick={() => { setOpen(true); setError(null); }} disabled={data.teams.length < 2}>
          <Plus size={17} /> Nova competição
        </Button>
      </div>

      {data.competitions.length === 0 || !competition ? (
        <EmptyState
          title="Sem competições ativas"
          description="Cria uma liga, taça ou torneio personalizado com as tuas equipas."
          action={<Button onClick={() => setOpen(true)} disabled={data.teams.length < 2}>Criar competição</Button>}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {data.competitions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  item.id === competition.id
                    ? 'border-neon/60 bg-neon/10 text-neon'
                    : 'border-line bg-panel text-muted hover:text-white'
                }`}
              >
                <Trophy size={14} />
                {item.name}
                {item.status === 'finished' && <Badge tone="neon">Campeão</Badge>}
              </button>
            ))}
          </div>

          {champion && (
            <Card className="flex flex-wrap items-center gap-4 border-amber-400/35 bg-gradient-to-r from-amber-400/10 to-panel p-5 glow-neon">
              <Trophy size={34} className="text-amber-300" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">CAMPEÃO</div>
                <div className="flex items-center gap-2 text-xl font-black text-white">
                  <TeamCrest team={champion} size={32} /> {champion.name}
                </div>
              </div>
            </Card>
          )}

          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white">{competition.name}</h2>
              <Badge tone="neon">{FORMAT_LABELS[competition.format]}</Badge>
              <Badge>{competition.teamIds.length} equipas</Badge>
              <Badge>{realFixtures.filter((fixture) => fixture.played).length}/{realFixtures.length} jogos</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {nextRound !== null && (
                <Button size="sm" disabled={busy} onClick={() => simulateFixtures(playableFixtures.filter((fixture) => fixture.round === nextRound))}>
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <ChevronRight size={15} />} Simular fase {nextRound}
                </Button>
              )}
              {nextRound !== null && (
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => simulateFixtures(fixtures)}>
                  Simular tudo
                </Button>
              )}
              <Button
                size="sm"
                variant="danger"
                ariaLabel="Eliminar competição"
                onClick={() => {
                  if (window.confirm(`Eliminar "${competition.name}" e o seu calendário?`)) {
                    void actions.removeCompetition(competition.id);
                  }
                }}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          </Card>

          {competition.format === 'league' ? (
            <StandingsTable standings={standings} teams={data.teams} championTeamId={competition.championTeamId} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {rounds.map((round) => (
                <Card key={round} className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-neon">{fixtures.find((fixture) => fixture.round === round)?.stage ?? `Fase ${round}`}</h3>
                    <Button size="sm" variant="ghost" disabled={busy || !playableFixtures.some((f) => f.round === round)} onClick={() => simulateFixtures(fixtures.filter((f) => f.round === round))}>
                      Simular
                    </Button>
                  </div>
                  <div className="flex flex-col gap-2">
                    {fixtures.filter((fixture) => fixture.round === round).map((fixture) => {
                      const home = teamById.get(fixture.homeTeamId ?? '');
                      const away = teamById.get(fixture.awayTeamId ?? '');
                      const winner = getFixtureWinner(fixture);
                      return (
                        <div key={fixture.id} className="flex items-center gap-2 rounded-xl border border-line/70 bg-ink/45 px-3 py-2 text-xs">
                          <span className={`flex min-w-0 flex-1 items-center gap-2 ${winner === fixture.homeTeamId ? 'font-bold text-white' : 'text-slate-300'}`}>
                            <TeamCrest team={home} size={22} />
                            <span className="truncate">{home?.shortName ?? 'A determinar'}</span>
                          </span>
                          <span className="rounded-lg bg-panel-2 px-2 py-1 font-black tabular-nums text-white">
                            {fixture.played && fixture.homeTeamId && fixture.awayTeamId
                              ? `${fixture.homeScore ?? 0} - ${fixture.awayScore ?? 0}`
                              : fixture.played
                                ? 'BYE'
                                : 'vs'}
                          </span>
                          <span className={`flex min-w-0 flex-1 items-center justify-end gap-2 ${winner === fixture.awayTeamId ? 'font-bold text-white' : 'text-slate-300'}`}>
                            <span className="truncate">{away?.shortName ?? 'A determinar'}</span>
                            <TeamCrest team={away} size={22} />
                          </span>
                          {fixture.homePenalties !== undefined && fixture.awayPenalties !== undefined && (
                            <span className="text-[10px] text-amber-300">({fixture.homePenalties}-{fixture.awayPenalties})</span>
                          )}
                          {fixture.played && !fixture.awayTeamId && <Check size={13} className="text-neon" />}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ))}
            </div>
          )}

          <Card className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <CalendarDays size={18} className="text-neon" />
              <h2 className="text-base font-bold text-white">Calendário e jornadas</h2>
            </div>
            <div className="flex flex-col gap-5">
              {rounds.map((round) => (
                <div key={round}>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neon">
                      {fixtures.find((fixture) => fixture.round === round)?.stage ?? `Jornada ${round}`}
                    </h3>
                    <span className="text-[11px] text-muted">
                      {realFixtures.filter((fixture) => fixture.round === round && fixture.played).length}/
                      {realFixtures.filter((fixture) => fixture.round === round).length} jogos
                    </span>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    {fixtures.filter((fixture) => fixture.round === round).map((fixture) => {
                      const home = teamById.get(fixture.homeTeamId ?? '');
                      const away = teamById.get(fixture.awayTeamId ?? '');
                      return (
                        <div key={fixture.id} className="flex items-center gap-2 rounded-xl border border-line/70 bg-ink/45 px-3 py-2 text-xs">
                          <TeamCrest team={home} size={22} />
                          <span className="min-w-0 flex-1 truncate text-right font-semibold text-slate-100">{home?.shortName ?? '—'}</span>
                          <button
                            type="button"
                            disabled={busy || fixture.played || !home || !away}
                            onClick={() => simulateFixtures([fixture])}
                            className="min-w-[54px] rounded-lg border border-neon/30 bg-neon/10 px-2 py-1 text-center font-black tabular-nums text-white transition enabled:hover:bg-neon/20 disabled:cursor-default disabled:opacity-100"
                            title={fixture.played ? 'Jogo concluído' : 'Simular este jogo'}
                          >
                            {fixture.played ? `${fixture.homeScore} - ${fixture.awayScore}` : 'JOGAR'}
                          </button>
                          <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">{away?.shortName ?? '—'}</span>
                          <TeamCrest team={away} size={22} />
                          <div className="shrink-0"><WatchLiveButton compact match={{ id: fixture.id, home: home?.name ?? 'Casa', away: away?.name ?? 'Fora', league: competition?.name }} /></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <Modal open={open} title="Nova competição" onClose={() => setOpen(false)} wide>
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome">
              <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Liga Premium 2026" />
            </Field>
            <Field label="Formato">
              <select className={inputClass} value={format} onChange={(event) => setFormat(event.target.value as CompetitionFormat)}>
                {(Object.keys(FORMAT_LABELS) as CompetitionFormat[]).map((item) => (
                  <option key={item} value={item}>{FORMAT_LABELS[item]}</option>
                ))}
              </select>
            </Field>
          </div>

          {format === 'league' && (
            <Field label="Volta(s)">
              <select className={inputClass} value={legs} onChange={(event) => setLegs(Number(event.target.value) as 1 | 2)}>
                <option value={1}>1 volta (todos contra todos uma vez)</option>
                <option value={2}>2 voltas (casa e fora)</option>
              </select>
            </Field>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted">
              <span>Equipas participantes ({pickedTeams.length} selecionadas)</span>
              <button type="button" className="font-semibold text-neon hover:underline" onClick={() => setPickedTeams(data.teams.map((team) => team.id))}>
                Selecionar todas
              </button>
            </div>
            <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
              {data.teams.map((team) => {
                const selected = pickedTeams.includes(team.id);
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => toggleTeam(team.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      selected ? 'border-neon/60 bg-neon/10 text-white' : 'border-line bg-ink/45 text-muted hover:text-white'
                    }`}
                  >
                    <TeamCrest team={team} size={26} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{team.name}</span>
                    {selected && <Check size={15} className="text-neon" />}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={create}><Trophy size={15} /> Criar e gerar calendário</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
