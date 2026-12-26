import type { Formation, Player, Position, Tactic, Team, TeamAttributes } from './types';

export const ATTRIBUTE_RANGE = { min: 30, max: 99 } as const;

const DEFAULT_FORMATIONS: readonly Formation[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2', '4-1-4-1'];
const FIRST_NAMES = ['Diogo', 'Rafael', 'Tomás', 'João', 'Miguel', 'André', 'Pedro', 'Luís', 'Gonçalo', 'Tiago', 'Bruno', 'Nuno', 'Rui', 'Sérgio', 'Vasco', 'Dário'];
const LAST_NAMES = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Jesus', 'Ribeiro', 'Alves', 'Carvalho', 'Lopes', 'Soares', 'Nunes', 'Mendes'];

export function uid(prefix: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

export function clampAttribute(value: number): number {
  return Math.max(ATTRIBUTE_RANGE.min, Math.min(ATTRIBUTE_RANGE.max, Math.round(value)));
}

export function generateSquad(teamName: string, level: number, seedOffset = 0): Player[] {
  const positions: Position[] = [
    'GR', 'GR',
    'DEF', 'DEF', 'DEF', 'DEF', 'DEF',
    'MED', 'MED', 'MED', 'MED', 'MED',
    'AVA', 'AVA', 'AVA', 'AVA',
  ];
  return positions.map((position, index) => {
    const nameIndex = (index * 3 + seedOffset * 5) % FIRST_NAMES.length;
    const surnameIndex = (index * 5 + seedOffset * 7) % LAST_NAMES.length;
    const positionDelta = position === 'GR' ? -2 : position === 'AVA' ? 3 : 0;
    const variation = ((index * 7 + seedOffset * 11) % 9) - 4;
    return {
      id: `${teamName.toLowerCase().replace(/[^a-z0-9]/g, '')}-p${index + 1}`,
      name: `${FIRST_NAMES[nameIndex]} ${LAST_NAMES[surnameIndex]}`,
      position,
      number: index + 1,
      rating: clampAttribute(level + positionDelta + variation),
      pace: clampAttribute(level + positionDelta + variation + (position === 'AVA' || position === 'MED' ? 4 : -3)),
      finishing: clampAttribute(level + (position === 'AVA' ? 6 : position === 'MED' ? 0 : -8) + variation),
    };
  });
}

export interface TeamDraft {
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  attributes: TeamAttributes;
  formation: Formation;
  tactic: Tactic;
  players?: Player[];
}

export function createTeam(draft: TeamDraft, id = uid('team')): Team {
  const now = new Date().toISOString();
  const level = Math.round(
    (draft.attributes.attack + draft.attributes.defense + draft.attributes.midfield) / 3,
  );
  return {
    id,
    name: draft.name.trim(),
    shortName: (draft.shortName.trim() || draft.name.trim().slice(0, 3)).toUpperCase().slice(0, 4),
    primaryColor: draft.primaryColor,
    secondaryColor: draft.secondaryColor,
    stadium: draft.stadium.trim() || 'Estádio Municipal',
    attributes: {
      attack: clampAttribute(draft.attributes.attack),
      defense: clampAttribute(draft.attributes.defense),
      midfield: clampAttribute(draft.attributes.midfield),
      speed: clampAttribute(draft.attributes.speed),
      finishing: clampAttribute(draft.attributes.finishing),
      organization: clampAttribute(draft.attributes.organization),
      form: clampAttribute(draft.attributes.form),
    },
    formation: draft.formation,
    tactic: draft.tactic,
    players: (draft.players ?? generateSquad(draft.shortName || draft.name, level, draft.name.length)).map(
      (player, index) => ({ ...player, id: `${id}-p${index + 1}` }),
    ),
    createdAt: now,
    updatedAt: now,
  };
}

interface SeedTeam {
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  attributes: TeamAttributes;
  formation: Formation;
  tactic: Tactic;
}

const SEED_TEAMS: readonly SeedTeam[] = [
  {
    name: 'Atlético Neón',
    shortName: 'NEO',
    primaryColor: '#39ff88',
    secondaryColor: '#0b2418',
    stadium: 'Estádio da Luz Verde',
    attributes: { attack: 84, defense: 79, midfield: 83, speed: 86, finishing: 85, organization: 80, form: 72 },
    formation: '4-3-3',
    tactic: 'ofensivo',
  },
  {
    name: 'Futebol Clube Aurora',
    shortName: 'AUR',
    primaryColor: '#38bdf8',
    secondaryColor: '#0c2233',
    stadium: 'Arena Boreal',
    attributes: { attack: 81, defense: 82, midfield: 85, speed: 78, finishing: 80, organization: 86, form: 68 },
    formation: '4-2-3-1',
    tactic: 'posse',
  },
  {
    name: 'União Atlética',
    shortName: 'UNI',
    primaryColor: '#f59e0b',
    secondaryColor: '#2a1a06',
    stadium: 'Estádio do Sol',
    attributes: { attack: 77, defense: 76, midfield: 74, speed: 81, finishing: 76, organization: 72, form: 61 },
    formation: '4-4-2',
    tactic: 'contra-ataque',
  },
  {
    name: 'Clube Desportivo Vaga',
    shortName: 'VAG',
    primaryColor: '#a855f7',
    secondaryColor: '#1d1030',
    stadium: 'Parque das Marés',
    attributes: { attack: 79, defense: 71, midfield: 76, speed: 84, finishing: 78, organization: 68, form: 64 },
    formation: '3-5-2',
    tactic: 'ultra-ofensivo',
  },
  {
    name: 'Sporting Horizonte',
    shortName: 'HOR',
    primaryColor: '#ef4444',
    secondaryColor: '#2b0d0d',
    stadium: 'Estádio do Horizonte',
    attributes: { attack: 73, defense: 80, midfield: 75, speed: 72, finishing: 72, organization: 82, form: 57 },
    formation: '5-3-2',
    tactic: 'defensivo',
  },
  {
    name: 'Associação Ribeira',
    shortName: 'RIB',
    primaryColor: '#14b8a6',
    secondaryColor: '#082623',
    stadium: 'Campo da Ribeira',
    attributes: { attack: 70, defense: 72, midfield: 71, speed: 75, finishing: 69, organization: 74, form: 55 },
    formation: '4-1-4-1',
    tactic: 'equilibrado',
  },
  {
    name: 'Estrela do Norte',
    shortName: 'EST',
    primaryColor: '#eab308',
    secondaryColor: '#2b2405',
    stadium: 'Estádio Polar',
    attributes: { attack: 68, defense: 69, midfield: 67, speed: 73, finishing: 67, organization: 70, form: 52 },
    formation: '4-4-2',
    tactic: 'contra-ataque',
  },
  {
    name: 'Real Oceano',
    shortName: 'OCE',
    primaryColor: '#6366f1',
    secondaryColor: '#111536',
    stadium: 'Arena Atlântica',
    attributes: { attack: 65, defense: 68, midfield: 66, speed: 64, finishing: 64, organization: 71, form: 48 },
    formation: '4-2-3-1',
    tactic: 'ultra-defensivo',
  },
];

export function createSeedTeams(): Team[] {
  return SEED_TEAMS.map((seed, index) =>
    createTeam(
      { ...seed, players: generateSquad(seed.shortName, Math.round((seed.attributes.attack + seed.attributes.defense) / 2), index + 1) },
      `seed-team-${index + 1}`,
    ),
  );
}

export function createDefaultDraft(): TeamDraft {
  return {
    name: '',
    shortName: '',
    primaryColor: '#39ff88',
    secondaryColor: '#0c1b14',
    stadium: 'Estádio Municipal',
    attributes: { attack: 70, defense: 70, midfield: 70, speed: 70, finishing: 70, organization: 70, form: 55 },
    formation: DEFAULT_FORMATIONS[0]!,
    tactic: 'equilibrado',
  };
}
