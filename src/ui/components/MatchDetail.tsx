import { Trash2 } from 'lucide-react';
import { matchClockText } from '../../core/simulation/engine';
import type { MatchResult, Team } from '../../core/simulation/types';
import { EventTimeline } from './EventTimeline';
import { Pitch } from './Pitch';
import { Button, Modal } from './Primitives';
import { Scoreboard } from './Scoreboard';
import { StatComparison } from './StatComparison';

export function MatchDetail({
  match,
  teams,
  onClose,
  onDelete,
}: {
  match: MatchResult | null;
  teams: readonly Team[];
  onClose: () => void;
  onDelete?: (matchId: string) => void;
}) {
  const home = teams.find((team) => team.id === match?.homeTeamId);
  const away = teams.find((team) => team.id === match?.awayTeamId);
  const lastShot = [...(match?.events ?? [])].reverse().find((event) => event.pitchX !== undefined && event.pitchY !== undefined);
  const lastEvent = match?.events.at(-1);
  const clock = matchClockText(lastEvent?.minute ?? 90, lastEvent?.addedTime);

  return (
    <Modal open={Boolean(match)} title="Detalhe do jogo" onClose={onClose} wide>
      {match && (
        <div className="flex flex-col gap-5">
          <Scoreboard home={home} away={away} match={match} clock={clock} />
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <div className="flex flex-col gap-5">
              <Pitch home={home} away={away} lastEvent={lastShot} possessionHome={match.stats.home.possession} />
              <EventTimeline events={match.events} home={home} away={away} />
            </div>
            <StatComparison stats={match.stats} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
            <span>Data: {new Date(match.playedAt).toLocaleString('pt-PT')} · Seed {match.seed.toString(36)}</span>
            {onDelete && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (window.confirm('Eliminar este jogo do histórico?')) {
                    onDelete(match.id);
                    onClose();
                  }
                }}
              >
                <Trash2 size={14} /> Eliminar jogo
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
