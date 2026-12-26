import { useMemo, useState } from 'react';
import { ArrowLeftRight, CircleAlert, Flag, Goal, ShieldAlert, Timer, TriangleAlert } from 'lucide-react';
import { matchClockText } from '../../core/simulation/engine';
import type { MatchEvent, Team } from '../../core/simulation/types';
import { Badge, Button } from './Primitives';
import { TeamCrest } from './TeamCrest';

type TimelineFilter = 'todos' | 'golos' | 'cartoes';

function EventIcon({ type }: { type: MatchEvent['type'] }) {
  switch (type) {
    case 'shot':
    case 'penalty':
      return <Goal size={15} className="text-neon" />;
    case 'yellow_card':
      return <TriangleAlert size={15} className="text-amber-300" />;
    case 'red_card':
      return <ShieldAlert size={15} className="text-red-400" />;
    case 'substitution':
      return <ArrowLeftRight size={15} className="text-sky-300" />;
    case 'injury':
      return <CircleAlert size={15} className="text-orange-300" />;
    case 'corner':
      return <Flag size={15} className="text-purple-300" />;
    default:
      return <Timer size={15} className="text-muted" />;
  }
}

export function EventTimeline({
  events,
  home,
  away,
  title = 'Cronologia',
}: {
  events: readonly MatchEvent[];
  home: Team | undefined;
  away: Team | undefined;
  title?: string;
}) {
  const [filter, setFilter] = useState<TimelineFilter>('todos');

  const visible = useMemo(() => {
    const relevant = events.filter((event) => {
      if (filter === 'golos') return event.goal === true;
      if (filter === 'cartoes') return event.type === 'yellow_card' || event.type === 'red_card';
      return event.type !== 'kickoff' && event.type !== 'added_time';
    });
    return [...relevant].reverse();
  }, [events, filter]);

  return (
    <div className="rounded-2xl border border-line bg-panel/80 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-100">{title}</h3>
        <div className="flex gap-1.5">
          {(['todos', 'golos', 'cartoes'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                filter === option ? 'bg-neon text-ink' : 'bg-panel-2 text-muted hover:text-white'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">Sem acontecimentos neste filtro.</p>
      ) : (
        <ol className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
          {visible.map((event) => {
            const team = event.teamId === home?.id ? home : event.teamId === away?.id ? away : undefined;
            const isGoal = event.goal === true;
            return (
              <li
                key={event.id}
                className={`animate-rise-in flex items-start gap-3 rounded-xl border px-3 py-2.5 ${
                  isGoal
                    ? 'border-neon/40 bg-neon/10'
                    : event.type === 'red_card'
                      ? 'border-red-500/30 bg-red-500/10'
                      : 'border-line/70 bg-ink/45'
                }`}
              >
                <span className="w-10 shrink-0 pt-0.5 text-xs font-bold tabular-nums text-neon">
                  {matchClockText(event.minute, event.addedTime)}
                </span>
                <TeamCrest team={team} size={22} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <EventIcon type={event.type} />
                    <span className={`text-xs ${isGoal ? 'font-bold text-white' : 'text-slate-200'}`}>{event.description}</span>
                  </div>
                  {isGoal && (
                    <div className="mt-1 flex items-center gap-2">
                      <Badge tone="neon">GOLO</Badge>
                      {event.xG !== undefined && <span className="text-[10px] text-muted">xG {event.xG.toFixed(2)}</span>}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-3 flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => setFilter('todos')}>
          Mostrar tudo
        </Button>
      </div>
    </div>
  );
}
