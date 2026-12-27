import { useState } from 'react';
import { Edit3, Gamepad2, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { ATTRIBUTE_KEYS, ATTRIBUTE_LABELS, FORMATION_LABELS, TACTIC_LABELS, type Formation, type Player, type Position, type Tactic, type Team, type TeamAttributes } from '../../core/simulation/types';
import { createDefaultDraft, createTeam, generateSquad, uid, type TeamDraft } from '../../core/simulation/defaults';
import { Badge, Button, Card, EmptyState, Field, inputClass, Modal } from '../components/Primitives';
import { TeamCrest } from '../components/TeamCrest';
import type { AppController } from '../../app/useAppData';

const COLOR_PRESETS = ['#39ff88', '#38bdf8', '#f59e0b', '#ef4444', '#a855f7', '#14b8a6', '#eab308', '#6366f1'];
const POSITIONS: Position[] = ['GR', 'DEF', 'MED', 'AVA'];

function overall(team: Team): number {
  return Math.round(
    (team.attributes.attack +
      team.attributes.defense +
      team.attributes.midfield +
      team.attributes.speed +
      team.attributes.finishing +
      team.attributes.organization) /
      6,
  );
}

export function TeamsPage({
  controller,
  onSimulateTeam,
}: {
  controller: AppController;
  onSimulateTeam: (teamId: string) => void;
}) {
  const { data, actions } = controller;
  const [editing, setEditing] = useState<Team | null>(null);
  const [draft, setDraft] = useState<TeamDraft>(createDefaultDraft);
  const [tab, setTab] = useState<'clube' | 'plantel'>('clube');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    const base = createDefaultDraft();
    setEditing(null);
    setDraft({
      ...base,
      players: generateSquad('novo', 70, 0).map((player) => ({ ...player, id: uid('player') })),
    });
    setTab('clube');
    setError(null);
    setOpen(true);
  };

  const openEdit = (team: Team) => {
    setEditing(team);
    setDraft({
      name: team.name,
      shortName: team.shortName,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      stadium: team.stadium,
      attributes: { ...team.attributes },
      formation: team.formation,
      tactic: team.tactic,
      players: team.players.map((player) => ({ ...player })),
    });
    setTab('clube');
    setError(null);
    setOpen(true);
  };

  const setAttribute = (key: keyof TeamAttributes, value: number) => {
    setDraft((current) => ({
      ...current,
      attributes: { ...current.attributes, [key]: Math.max(30, Math.min(99, value)) },
    }));
  };

  const updatePlayer = (playerId: string, patch: Partial<Player>) => {
    setDraft((current) => ({
      ...current,
      players: (current.players ?? []).map((player) => (player.id === playerId ? { ...player, ...patch } : player)),
    }));
  };

  const addPlayer = () => {
    const players = draft.players ?? [];
    const next: Player = {
      id: uid('player'),
      name: 'Novo Jogador',
      position: 'MED',
      number: players.length + 1,
      rating: 70,
      pace: 70,
      finishing: 70,
    };
    setDraft((current) => ({ ...current, players: [...(current.players ?? []), next] }));
  };

  const save = async () => {
    if (draft.name.trim().length < 2) {
      setError('Indica um nome com pelo menos 2 caracteres.');
      return;
    }
    const team = createTeam(draft, editing?.id ?? uid('team'));
    if (editing) team.createdAt = editing.createdAt;
    try {
      await actions.upsertTeam(team);
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível guardar.');
    }
  };

  const remove = async (team: Team) => {
    if (!window.confirm(`Eliminar "${team.name}"? Os jogos já registados serão preservados.`)) return;
    await actions.removeTeam(team.id);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">Equipas</h1>
          <p className="mt-1 text-sm text-muted">Cria clubes, ajusta atributos, táticas e plantéis.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={17} /> Nova equipa
        </Button>
      </div>

      {data.teams.length === 0 ? (
        <EmptyState title="Sem equipas" description="Cria a primeira equipa para começar a simular." action={<Button onClick={openCreate}>Criar equipa</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.teams.map((team) => (
            <Card key={team.id} className="flex flex-col gap-4 p-5 transition hover:border-neon/40">
              <div className="flex items-start gap-3">
                <TeamCrest team={team} size={56} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-bold text-white">{team.name}</h2>
                  <p className="truncate text-xs text-muted">{team.stadium}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge tone="neon">{team.formation}</Badge>
                    <Badge>{TACTIC_LABELS[team.tactic]}</Badge>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black tabular-nums text-neon">{overall(team)}</div>
                  <div className="text-[10px] uppercase tracking-wider text-muted">GERAL</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {ATTRIBUTE_KEYS.map((key) => (
                  <div key={key}>
                    <div className="flex justify-between text-[10px] text-muted">
                      <span>{ATTRIBUTE_LABELS[key]}</span>
                      <span className="font-bold tabular-nums text-slate-200">{team.attributes[key]}</span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-neon/80" style={{ width: `${team.attributes[key]}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-muted">
                <Users size={13} className="text-neon" />
                {team.players.length} jogadores no plantel
              </div>

              <div className="mt-auto flex flex-wrap gap-2 border-t border-line/70 pt-3">
                <Button size="sm" variant="primary" onClick={() => onSimulateTeam(team.id)}>
                  <Gamepad2 size={14} /> Simular
                </Button>
                <Button size="sm" variant="secondary" onClick={() => openEdit(team)}>
                  <Pencil size={14} /> Editar
                </Button>
                <Button size="sm" variant="danger" onClick={() => remove(team)} ariaLabel={`Eliminar ${team.name}`}>
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} title={editing ? `Editar ${editing.name}` : 'Nova equipa'} onClose={() => setOpen(false)} wide>
        <div className="mb-4 flex gap-2 border-b border-line pb-3">
          {(['clube', 'plantel'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTab(option)}
              className={`rounded-xl px-4 py-2 text-xs font-bold capitalize transition ${tab === option ? 'bg-neon text-ink' : 'bg-panel-2 text-muted hover:text-white'}`}
            >
              {option === 'clube' ? 'Clube e atributos' : `Plantel (${draft.players?.length ?? 0})`}
            </button>
          ))}
        </div>

        {tab === 'clube' ? (
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome do clube">
                <input className={inputClass} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Ex.: Atlético Lisboa" />
              </Field>
              <Field label="Sigla (até 4 letras)">
                <input className={inputClass} maxLength={4} value={draft.shortName} onChange={(event) => setDraft({ ...draft, shortName: event.target.value.toUpperCase() })} placeholder="NEO" />
              </Field>
              <Field label="Estádio">
                <input className={inputClass} value={draft.stadium} onChange={(event) => setDraft({ ...draft, stadium: event.target.value })} placeholder="Estádio Municipal" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Formação">
                  <select className={inputClass} value={draft.formation} onChange={(event) => setDraft({ ...draft, formation: event.target.value as Formation })}>
                    {(Object.keys(FORMATION_LABELS) as Formation[]).map((formation) => (
                      <option key={formation} value={formation}>{FORMATION_LABELS[formation]}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Tática">
                  <select className={inputClass} value={draft.tactic} onChange={(event) => setDraft({ ...draft, tactic: event.target.value as Tactic })}>
                    {(Object.keys(TACTIC_LABELS) as Tactic[]).map((tactic) => (
                      <option key={tactic} value={tactic}>{TACTIC_LABELS[tactic]}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-muted">Cor principal do emblema</span>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Cor ${color}`}
                    onClick={() => setDraft({ ...draft, primaryColor: color })}
                    className={`h-8 w-8 rounded-full border-2 transition ${draft.primaryColor === color ? 'scale-110 border-white' : 'border-transparent'}`}
                    style={{ background: color }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Cor personalizada"
                  value={draft.primaryColor}
                  onChange={(event) => setDraft({ ...draft, primaryColor: event.target.value })}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-line bg-transparent"
                />
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-line bg-ink/40 p-4 sm:grid-cols-2">
              {ATTRIBUTE_KEYS.map((key) => (
                <div key={key}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-200">{ATTRIBUTE_LABELS[key]}</span>
                    <span className="font-bold tabular-nums text-neon">{draft.attributes[key]}</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={99}
                    value={draft.attributes[key]}
                    onChange={(event) => setAttribute(key, Number(event.target.value))}
                    className="mt-1 w-full accent-[#39ff88]"
                    aria-label={ATTRIBUTE_LABELS[key]}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted">A qualidade do plantel influencia o desempenho em campo.</p>
              <Button size="sm" variant="secondary" onClick={addPlayer}>
                <Plus size={14} /> Jogador
              </Button>
            </div>
            <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
              {(draft.players ?? []).map((player) => (
                <div key={player.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-xl border border-line/70 bg-ink/45 p-2.5 sm:grid-cols-[40px_1fr_70px_70px_70px_auto]">
                  <input
                    className="w-10 rounded-lg border border-line bg-panel px-1 py-1 text-center text-xs tabular-nums text-white"
                    type="number"
                    min={1}
                    max={99}
                    value={player.number}
                    onChange={(event) => updatePlayer(player.id, { number: Number(event.target.value) })}
                    aria-label="Número"
                  />
                  <input
                    className={inputClass}
                    value={player.name}
                    onChange={(event) => updatePlayer(player.id, { name: event.target.value })}
                    aria-label="Nome do jogador"
                  />
                  <select
                    className={inputClass}
                    value={player.position}
                    onChange={(event) => updatePlayer(player.id, { position: event.target.value as Position })}
                    aria-label="Posição"
                  >
                    {POSITIONS.map((position) => <option key={position} value={position}>{position}</option>)}
                  </select>
                  <input
                    className={inputClass}
                    type="number"
                    min={30}
                    max={99}
                    value={player.rating}
                    onChange={(event) => updatePlayer(player.id, { rating: Math.max(30, Math.min(99, Number(event.target.value))) })}
                    title="Classificação geral"
                    aria-label="Classificação"
                  />
                  <input
                    className={inputClass}
                    type="number"
                    min={30}
                    max={99}
                    value={player.finishing}
                    onChange={(event) => updatePlayer(player.id, { finishing: Math.max(30, Math.min(99, Number(event.target.value))) })}
                    title="Finalização"
                    aria-label="Finalização"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, players: (draft.players ?? []).filter((item) => item.id !== player.id) })}
                    className="rounded-lg p-2 text-muted hover:bg-red-500/15 hover:text-red-300"
                    aria-label={`Remover ${player.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-muted">Colunas: Nº · Nome · Posição · Geral · Finalização</p>
          </div>
        )}

        {error && <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

        <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={save}><Edit3 size={15} /> Guardar equipa</Button>
        </div>
      </Modal>
    </div>
  );
}
