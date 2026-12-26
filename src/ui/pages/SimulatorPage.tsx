import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Gauge, Pause, Play, RotateCcw, Shuffle, Sparkles, Trophy } from 'lucide-react';
import { deriveStats, matchClockText, simulateMatch } from '../../core/simulation/engine';
import type { MatchResult } from '../../core/simulation/types';
import type { AppController } from '../../app/useAppData';
import { EventTimeline } from '../components/EventTimeline';
import { Pitch } from '../components/Pitch';
import { Badge, Button, Card, Field, inputClass } from '../components/Primitives';
import { Scoreboard } from '../components/Scoreboard';
import { StatComparison } from '../components/StatComparison';

export function SimulatorPage({
  controller,
  initialHomeId,
}: {
  controller: AppController;
  initialHomeId?: string;
}) {
  const { data, actions } = controller;
  const [homeId, setHomeId] = useState(initialHomeId ?? data.teams[0]?.id ?? '');
  const [awayId, setAwayId] = useState('');
  const [venue, setVenue] = useState<'home' | 'neutral'>('home');
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [visibleCount, setVisibleCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);
  const savedRef = useRef<string | null>(null);

  const teams = data.teams;
  const home = teams.find((team) => team.id === homeId) ?? teams[0];
  const away = (awayId ? teams.find((team) => team.id === awayId) : undefined) ??
    teams.find((team) => team.id !== home?.id);

  useEffect(() => {
    if (!homeId && teams[0]) setHomeId(teams[0].id);
  }, [homeId, teams]);

  useEffect(() => {
    if (initialHomeId) setHomeId(initialHomeId);
  }, [initialHomeId]);

  useEffect(() => {
    if (!playing || !match) return;
    if (visibleCount >= match.events.length) {
      setPlaying(false);
      return;
    }
    const delay = speed === 1 ? 120 : speed === 2 ? 55 : 22;
    const timer = window.setTimeout(() => setVisibleCount((count) => count + 1), delay);
    return () => window.clearTimeout(timer);
  }, [playing, match, visibleCount, speed]);

  useEffect(() => {
    if (!match || visibleCount < match.events.length || savedRef.current === match.id) return;
    savedRef.current = match.id;
    void actions.recordMatch(match).catch(() => undefined);
  }, [match, visibleCount, actions.recordMatch]);

  const visibleEvents = useMemo(() => match?.events.slice(0, visibleCount) ?? [], [match, visibleCount]);
  const lastEvent = visibleEvents[visibleEvents.length - 1];
  const clock = lastEvent ? matchClockText(lastEvent.minute, lastEvent.addedTime) : "0'";
  const liveStats = useMemo(
    () => (match && home && away ? deriveStats(visibleEvents, match.stats.home.possession, home, away) : null),
    [match, visibleEvents, home, away],
  );
  const finished = Boolean(match && visibleCount >= match.events.length);

  const start = (instant = false) => {
    if (!home || !away || home.id === away.id) return;
    const result = simulateMatch({ home, away, venue });
    savedRef.current = null;
    setMatch(result);
    setVisibleCount(instant ? result.events.length : 1);
    setPlaying(!instant);
  };

  const randomPair = () => {
    if (teams.length < 2) return;
    const firstIndex = Math.floor(Math.random() * teams.length);
    let secondIndex = Math.floor(Math.random() * (teams.length - 1));
    if (secondIndex >= firstIndex) secondIndex += 1;
    setHomeId(teams[firstIndex]!.id);
    setAwayId(teams[secondIndex]!.id);
    setMatch(null);
    setPlaying(false);
    setVisibleCount(0);
  };

  if (teams.length < 2) {
    return (
      <Card className="p-8 text-center text-sm text-muted">
        Cria pelo menos duas equipas para simular um jogo.
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">Simulador ao vivo</h1>
          <p className="mt-1 text-sm text-muted">Acompanha os 90 minutos, acontecimentos, xG e estatísticas.</p>
        </div>
        <Button variant="secondary" onClick={randomPair}>
          <Shuffle size={16} /> Sortear equipes
        </Button>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_150px_auto]">
          <Field label="Equipa da casa">
            <select className={inputClass} value={home?.id ?? ''} onChange={(event) => { setHomeId(event.target.value); setMatch(null); setPlaying(false); }}>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </Field>
          <Field label="Equipa visitante">
            <select className={inputClass} value={away?.id ?? ''} onChange={(event) => { setAwayId(event.target.value); setMatch(null); setPlaying(false); }}>
              {teams.filter((team) => team.id !== home?.id).map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </Field>
          <Field label="Local">
            <select className={inputClass} value={venue} onChange={(event) => setVenue(event.target.value as 'home' | 'neutral')}>
              <option value="home">Casa</option>
              <option value="neutral">Neutro</option>
            </select>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => start(false)} disabled={home?.id === away?.id}>
              <Play size={16} /> Simular ao vivo
            </Button>
            <Button variant="secondary" onClick={() => start(true)} disabled={home?.id === away?.id} title="Simular e mostrar resultado final">
              <FastForward size={16} />
            </Button>
          </div>
        </div>
      </Card>

      {match && home && away && liveStats ? (
        <div className="flex flex-col gap-5">
          <Scoreboard home={home} away={away} match={match} clock={clock} />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel/80 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={finished ? 'neon' : 'amber'}>
                {finished ? 'FIM DE JOGO' : playing ? 'EM DIRETO' : 'PAUSA'}
              </Badge>
              <span className="text-xs text-muted">
                {visibleEvents.length}/{match.events.length} acontecimentos · seed {match.seed.toString(36)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-line bg-ink/60 p-1">
                <Gauge size={14} className="ml-1.5 text-muted" />
                {([1, 2, 4] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSpeed(option)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold ${speed === option ? 'bg-neon text-ink' : 'text-muted hover:text-white'}`}
                  >
                    {option}x
                  </button>
                ))}
              </div>
              {!finished && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => setPlaying((value) => !value)}>
                    {playing ? <Pause size={14} /> : <Play size={14} />}
                    {playing ? 'Pausar' : 'Retomar'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setVisibleCount(match.events.length)}>
                    Ir ao fim
                  </Button>
                </>
              )}
              <Button size="sm" variant="ghost" onClick={() => start(false)}>
                <RotateCcw size={14} /> Repetir
              </Button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <div className="flex flex-col gap-5">
              <Pitch home={home} away={away} lastEvent={lastEvent} possessionHome={liveStats.home.possession} live={playing} />
              {finished && (
                <Card className="flex items-center gap-3 border-neon/30 bg-neon/5 p-4">
                  <Trophy size={22} className="text-neon" />
                  <div className="text-xs">
                    <div className="font-bold text-white">Homem do Jogo: {match.manOfTheMatch.playerName}</div>
                    <div className="text-muted">Classificação {match.manOfTheMatch.rating.toFixed(1)} · Resultado guardado automaticamente</div>
                  </div>
                </Card>
              )}
              <EventTimeline events={visibleEvents} home={home} away={away} />
            </div>
            <StatComparison stats={liveStats} />
          </div>
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <Sparkles size={30} className="text-neon" />
          <h2 className="text-lg font-bold text-white">Pronto para o apito inicial</h2>
          <p className="max-w-md text-sm text-muted">
            Escolhe as equipas e inicia a simulação. Cada minuto é calculado a partir dos atributos, forma, tática e plantel.
          </p>
          <Button onClick={() => start(false)}><Play size={16} /> Começar jogo</Button>
        </Card>
      )}
    </div>
  );
}
