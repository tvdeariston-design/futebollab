import { createRng, randomSeed, type Rng } from './rng';
import type {
  EventType,
  MatchEvent,
  MatchInput,
  MatchResult,
  MatchStats,
  ManOfTheMatch,
  Player,
  Position,
  SideStats,
  Tactic,
  Team,
  TeamAttributes,
} from './types';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round = (value: number, decimals = 2) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

interface TacticProfile {
  attack: number;
  defense: number;
  midfield: number;
  possession: number;
  shotRate: number;
  foulRate: number;
}

const TACTICS: Record<Tactic, TacticProfile> = {
  'ultra-defensivo': { attack: -12, defense: 9, midfield: -3, possession: -14, shotRate: 0.76, foulRate: 1.2 },
  defensivo: { attack: -6, defense: 5, midfield: -1, possession: -7, shotRate: 0.88, foulRate: 1.1 },
  equilibrado: { attack: 0, defense: 0, midfield: 0, possession: 0, shotRate: 1, foulRate: 1 },
  ofensivo: { attack: 6, defense: -4, midfield: 2, possession: 5, shotRate: 1.14, foulRate: 0.94 },
  'ultra-ofensivo': { attack: 12, defense: -9, midfield: 2, possession: 7, shotRate: 1.28, foulRate: 0.9 },
  'contra-ataque': { attack: 2, defense: 5, midfield: -6, possession: -12, shotRate: 0.94, foulRate: 1.12 },
  posse: { attack: 1, defense: 2, midfield: 8, possession: 15, shotRate: 0.98, foulRate: 0.82 },
};

const FORMATION_MODIFIERS: Record<Team['formation'], Partial<TeamAttributes>> = {
  '4-3-3': { attack: 3, midfield: 1, defense: -1 },
  '4-4-2': { attack: 1, midfield: 0, defense: 1 },
  '4-2-3-1': { attack: 2, midfield: 2, defense: 0 },
  '3-5-2': { attack: 3, midfield: 4, defense: -3 },
  '5-3-2': { attack: -3, midfield: 0, defense: 5 },
  '4-1-4-1': { attack: 0, midfield: 3, defense: 2 },
};

interface SideState {
  team: Team;
  attack: number;
  defense: number;
  midfield: number;
  speed: number;
  finishing: number;
  organization: number;
  shotRate: number;
  foulRate: number;
  possessionWeight: number;
  redCards: number;
  yellowByPlayer: Map<string, number>;
  subbedOut: Set<string>;
  injured: Set<string>;
  subCount: number;
  score: number;
}

interface Tick {
  minute: number;
  addedTime?: number;
}

function squadLineRating(players: readonly Player[], positions: readonly Position[]): number {
  const line = players.filter((player) => positions.includes(player.position));
  if (line.length === 0) return 72;
  return line.reduce((sum, player) => sum + player.rating, 0) / line.length;
}

function createSideState(
  team: Team,
  opponent: Team,
  isHome: boolean,
  venue: MatchInput['venue'],
): SideState {
  const tactic = TACTICS[team.tactic] ?? TACTICS.equilibrado;
  const formation = FORMATION_MODIFIERS[team.formation] ?? {};
  const homeBonus = isHome && venue !== 'neutral' ? 1 : 0;
  const squadAttack = (squadLineRating(team.players, ['AVA', 'MED']) - 72) * 0.35;
  const squadDefense = (squadLineRating(team.players, ['GR', 'DEF']) - 72) * 0.35;
  const squadMidfield = (squadLineRating(team.players, ['MED']) - 72) * 0.25;
  const formDelta = (team.attributes.form - 50) * 0.12;

  return {
    team,
    attack: clamp(
      team.attributes.attack + tactic.attack + (formation.attack ?? 0) + squadAttack + formDelta + homeBonus * 3,
      25,
      110,
    ),
    defense: clamp(
      team.attributes.defense + tactic.defense + (formation.defense ?? 0) + squadDefense + formDelta * 0.6 + homeBonus * 2,
      25,
      110,
    ),
    midfield: clamp(
      team.attributes.midfield + tactic.midfield + (formation.midfield ?? 0) + squadMidfield + homeBonus * 1.5,
      25,
      110,
    ),
    speed: clamp(team.attributes.speed, 25, 110),
    finishing: clamp(team.attributes.finishing + squadAttack * 0.4, 25, 110),
    organization: clamp(team.attributes.organization + (formation.defense ?? 0) * 0.5 + (opponent.attributes.attack - 70) * 0.02, 25, 110),
    shotRate: tactic.shotRate * (isHome && venue !== 'neutral' ? 1.05 : 1) * (1 + (team.attributes.form - 50) * 0.002),
    foulRate: tactic.foulRate * (isHome && venue !== 'neutral' ? 0.96 : 1.04),
    possessionWeight: clamp(team.attributes.midfield + team.attributes.organization * 0.45 + tactic.possession + homeBonus * 3, 30, 115),
    redCards: 0,
    yellowByPlayer: new Map(),
    subbedOut: new Set(),
    injured: new Set(),
    subCount: 0,
    score: 0,
  };
}

function availablePlayers(side: SideState): Player[] {
  if (side.team.players.length === 0) return [];
  return side.team.players.filter(
    (player) => !side.subbedOut.has(player.id) && !side.injured.has(player.id),
  );
}

function pickPlayer(side: SideState, rng: Rng, preferred: readonly Position[]): Player | undefined {
  const pool = availablePlayers(side);
  if (pool.length === 0) return undefined;
  const weighted = pool.map((player) => ({
    player,
    weight: preferred.includes(player.position) ? 4 : player.position === 'GR' ? 0.05 : 1,
  }));
  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  let target = rng.next() * total;
  for (const item of weighted) {
    target -= item.weight;
    if (target <= 0) return item.player;
  }
  return weighted[weighted.length - 1]?.player;
}

function buildSyntheticName(side: SideState, number: number): string {
  return `${side.team.shortName} #${number}`;
}

function createEvent(
  events: MatchEvent[],
  tick: Tick,
  type: EventType,
  side: SideState,
  description: string,
  extra: Partial<MatchEvent> = {},
): MatchEvent {
  const event: MatchEvent = {
    id: `ev-${events.length + 1}`,
    minute: tick.minute,
    addedTime: tick.addedTime,
    type,
    teamId: side.team.id,
    description,
    ...extra,
  };
  events.push(event);
  return event;
}

function effectiveAttack(side: SideState, tick: Tick): number {
  const fatigue = tick.minute >= 75 ? (tick.minute - 75) * 0.18 : 0;
  return side.attack - side.redCards * 13 - fatigue;
}

function effectiveDefense(side: SideState, tick: Tick): number {
  const fatigue = tick.minute >= 75 ? (tick.minute - 75) * 0.1 : 0;
  return side.defense - side.redCards * 11 - fatigue;
}

function generateShots(
  tick: Tick,
  attacking: SideState,
  defending: SideState,
  events: MatchEvent[],
  rng: Rng,
  scores: Map<string, number>,
) {
  const attack = effectiveAttack(attacking, tick);
  const defense = effectiveDefense(defending, tick);
  const edge = (attack - defense) / 26;
  const lambda = 0.142 * attacking.shotRate * clamp(1 + edge * 0.32, 0.52, 1.7);

  if (!rng.chance(clamp(lambda, 0.02, 0.34))) return;

  const distanceBias = clamp((attack - defense) / 45, -0.3, 0.3);
  const pitchX = round(clamp(rng.range(70, 97) + distanceBias * 12, 62, 99), 1);
  const pitchY = round(rng.range(12, 88), 1);
  const distance = Math.hypot(100 - pitchX, pitchY - 50);
  const anglePenalty = clamp(1 - Math.abs(pitchY - 50) / 90, 0.55, 1);
  const baseXg = clamp(0.32 * Math.exp(-distance / 19) * anglePenalty, 0.012, 0.38);
  const quality = clamp(
    1 + (attacking.finishing - defending.organization) * 0.0045 + (attacking.speed - defending.speed) * 0.0015,
    0.72,
    1.35,
  );
  const xG = round(clamp(baseXg * quality, 0.01, 0.72), 3);
  const goal = rng.chance(xG);
  const onTarget = goal || rng.chance(clamp(0.34 + (attacking.finishing - 65) * 0.004, 0.18, 0.58));
  const shooter = pickPlayer(attacking, rng, ['AVA', 'MED']) ?? {
    id: 'unknown',
    name: buildSyntheticName(attacking, 9),
    position: 'AVA' as Position,
    number: 9,
    rating: 70,
    pace: 70,
    finishing: 70,
  };
  const keeper = pickPlayer(defending, rng, ['GR'])?.name ?? 'o guarda-redes';

  const description = goal
    ? `GOLO de ${shooter.name}! Remate de ${Math.round(distance)} m que vence ${keeper}.`
    : onTarget
      ? `${shooter.name} remata à baliza e ${keeper} defende.`
      : `${shooter.name} remata_fora (${Math.round(distance)} m).`.replace('remata_fora', 'remata ao lado');

  createEvent(events, tick, 'shot', attacking, description, {
    playerId: shooter.id,
    playerName: shooter.name,
    xG,
    onTarget,
    goal,
    pitchX,
    pitchY,
  });

  if (goal) {
    attacking.score += 1;
    scores.set(shooter.name, (scores.get(shooter.name) ?? 0) + 3);
  } else {
    scores.set(shooter.name, (scores.get(shooter.name) ?? 0) + (onTarget ? 0.4 : 0.1) + xG);
    if (!onTarget && rng.chance(0.3)) {
      createEvent(events, tick, 'corner', attacking, `Canto conquistado após remate de ${shooter.name}.`, {
        playerName: shooter.name,
      });
    }
  }
}

function generateFoul(
  tick: Tick,
  committing: SideState,
  victim: SideState,
  events: MatchEvent[],
  rng: Rng,
  scores: Map<string, number>,
) {
  const foulRate = 0.122 * committing.foulRate * clamp(1 + (victim.speed - committing.speed) * 0.004, 0.75, 1.35);
  if (!rng.chance(clamp(foulRate, 0.02, 0.26))) return;

  const offender = pickPlayer(committing, rng, ['DEF', 'MED']) ?? {
    id: 'unknown',
    name: buildSyntheticName(committing, 4),
    position: 'DEF' as Position,
    number: 4,
    rating: 70,
    pace: 70,
    finishing: 70,
  };
  const victimPlayer = pickPlayer(victim, rng, ['AVA', 'MED'])?.name ?? 'o adversário';

  createEvent(events, tick, 'foul', committing, `Falta de ${offender.name} sobre ${victimPlayer}.`, {
    playerId: offender.id,
    playerName: offender.name,
    secondaryPlayerName: victimPlayer,
  });

  if (rng.chance(0.0095)) {
    const taker = pickPlayer(victim, rng, ['AVA', 'MED'])?.name ?? buildSyntheticName(victim, 10);
    const xG = 0.76;
    const goal = rng.chance(xG);
    const description = goal
      ? `PENÁLTI convertido por ${taker} após falta de ${offender.name}!`
      : `Penálti de ${taker} defendido por ${pickPlayer(committing, rng, ['GR'])?.name ?? 'o guarda-redes'}.`;

    createEvent(events, tick, 'penalty', victim, description, {
      playerName: taker,
      xG,
      onTarget: true,
      goal,
      pitchX: 90,
      pitchY: 50,
    });
    if (goal) {
      victim.score += 1;
      scores.set(taker, (scores.get(taker) ?? 0) + 3);
    } else {
      scores.set(taker, (scores.get(taker) ?? 0) + 0.4);
    }
    return;
  }

  const yellowKey = offender.id === 'unknown' ? offender.name : offender.id;
  const previousYellows = committing.yellowByPlayer.get(yellowKey) ?? 0;

  if (rng.chance(0.0035)) {
    createEvent(events, tick, 'red_card', committing, `CARTÃO VERMELHO direto para ${offender.name}!`, {
      playerId: offender.id,
      playerName: offender.name,
    });
    committing.redCards += 1;
    scores.set(offender.name, (scores.get(offender.name) ?? 0) - 2.5);
  } else if (rng.chance(0.145)) {
    const secondYellow = previousYellows >= 1 && rng.chance(0.07);
    committing.yellowByPlayer.set(yellowKey, previousYellows + 1);
    createEvent(
      events,
      tick,
      'yellow_card',
      committing,
      secondYellow
        ? `Segundo amarelo para ${offender.name} — CARTÃO VERMELHO!`
        : `Cartão amarelo para ${offender.name}.`,
      { playerId: offender.id, playerName: offender.name },
    );
    scores.set(offender.name, (scores.get(offender.name) ?? 0) - (secondYellow ? 2 : 0.6));
    if (secondYellow) committing.redCards += 1;
  }
}

function generateCorner(tick: Tick, side: SideState, events: MatchEvent[], rng: Rng) {
  if (!rng.chance(0.027 * side.shotRate)) return;
  const taker = pickPlayer(side, rng, ['MED', 'AVA'])?.name ?? buildSyntheticName(side, 7);
  createEvent(events, tick, 'corner', side, `Canto a favor de ${side.team.shortName}, batido por ${taker}.`, {
    playerName: taker,
  });
}

function generateSubstitution(tick: Tick, side: SideState, events: MatchEvent[], rng: Rng) {
  if (side.subCount >= 3 || tick.minute < 55 || tick.minute > 86 || tick.addedTime) return;
  if (!rng.chance(0.075)) return;

  const onPitch = availablePlayers(side).filter((player) => player.position !== 'GR');
  if (onPitch.length === 0) return;
  const leaving = pickPlayer(side, rng, ['AVA', 'MED']);
  if (!leaving || leaving.position === 'GR') return;

  const benchNumber = 12 + side.subCount;
  const incoming: Player = {
    id: `${side.team.id}-sub-${benchNumber}-${tick.minute}`,
    name: `${side.team.shortName} #${benchNumber}`,
    position: leaving.position,
    number: benchNumber,
    rating: clamp(round(leaving.rating + rng.range(-4, 5)), 55, 95),
    pace: clamp(round(leaving.pace + rng.range(-5, 8)), 50, 99),
    finishing: clamp(round(leaving.finishing + rng.range(-5, 8)), 50, 99),
  };

  side.subbedOut.add(leaving.id);
  side.subCount += 1;
  createEvent(
    events,
    tick,
    'substitution',
    side,
    `Substituição: entra ${incoming.name} no lugar de ${leaving.name}.`,
    { playerId: leaving.id, playerName: incoming.name, secondaryPlayerName: leaving.name },
  );
}

function generateInjury(tick: Tick, side: SideState, events: MatchEvent[], rng: Rng) {
  if (!rng.chance(0.0018)) return;
  const injuredPlayer = pickPlayer(side, rng, ['DEF', 'MED', 'AVA']);
  if (!injuredPlayer) return;
  side.injured.add(injuredPlayer.id);
  createEvent(events, tick, 'injury', side, `${injuredPlayer.name} sai lesionado do relvado.`, {
    playerId: injuredPlayer.id,
    playerName: injuredPlayer.name,
  });
}

function buildTicks(rng: Rng): Tick[] {
  const firstHalfAdded = rng.int(1, 4);
  const secondHalfAdded = rng.int(2, 6);
  const ticks: Tick[] = [];
  for (let minute = 1; minute <= 45; minute += 1) ticks.push({ minute });
  for (let added = 1; added <= firstHalfAdded; added += 1) ticks.push({ minute: 45, addedTime: added });
  for (let minute = 46; minute <= 90; minute += 1) ticks.push({ minute });
  for (let added = 1; added <= secondHalfAdded; added += 1) ticks.push({ minute: 90, addedTime: added });
  return ticks;
}

export function deriveStats(
  events: readonly MatchEvent[],
  possessionHome: number,
  home: Team,
  away: Team,
): MatchStats {
  const build = (teamId: string, possession: number, team: Team): SideStats => {
    const own = events.filter((event) => event.teamId === teamId);
    const shots = own.filter((event) => event.type === 'shot' || event.type === 'penalty');
    const goals = shots.filter((event) => event.goal === true).length;
    const passes = Math.round(possession * 9.4 + team.attributes.organization * 0.65);
    const passRate = clamp(0.74 + (team.attributes.organization + team.attributes.midfield - 120) * 0.0018, 0.68, 0.9);
    return {
      goals,
      shots: shots.length,
      shotsOnTarget: shots.filter((event) => event.goal === true || event.onTarget === true).length,
      corners: own.filter((event) => event.type === 'corner').length,
      fouls: own.filter((event) => event.type === 'foul').length,
      yellowCards: own.filter((event) => event.type === 'yellow_card').length,
      redCards: own.filter((event) => event.type === 'red_card').length,
      penalties: own.filter((event) => event.type === 'penalty').length,
      xG: round(shots.reduce((sum, event) => sum + (event.xG ?? 0), 0), 2),
      possession,
      passes,
      passesCompleted: Math.round(passes * passRate),
    };
  };

  return {
    home: build(home.id, possessionHome, home),
    away: build(away.id, 100 - possessionHome, away),
  };
}

function selectManOfTheMatch(
  home: SideState,
  away: SideState,
  scores: Map<string, number>,
  rng: Rng,
): ManOfTheMatch {
  const candidates: ManOfTheMatch[] = [];
  for (const [side, bonus] of [
    [home, home.score > away.score ? 0.6 : 0],
    [away, away.score > home.score ? 0.6 : 0],
  ] as const) {
    for (const player of side.team.players) {
      candidates.push({
        playerId: player.id,
        playerName: player.name,
        teamId: side.team.id,
        rating: round(clamp(6.2 + (scores.get(player.name) ?? 0) * 0.45 + bonus + rng.range(-0.35, 0.35), 5, 10), 1),
      });
    }
  }
  if (candidates.length > 0) {
    return candidates.reduce((best, current) => (current.rating > best.rating ? current : best));
  }
  return {
    playerName: 'Jogador do Jogo',
    teamId: home.score >= away.score ? home.team.id : away.team.id,
    rating: 7.5,
  };
}

export function simulateMatch(input: MatchInput): MatchResult {
  if (input.home.id === input.away.id) {
    throw new Error('As equipas da casa e visitante devem ser diferentes.');
  }

  const seed = input.seed ?? randomSeed();
  const rng = createRng(seed);
  const venue = input.venue ?? 'home';
  const home = createSideState(input.home, input.away, true, venue);
  const away = createSideState(input.away, input.home, false, venue);
  const ticks = buildTicks(rng);
  const events: MatchEvent[] = [];
  const scores = new Map<string, number>();

  createEvent(events, ticks[0]!, 'kickoff', home, `Arranque do jogo em ${input.home.stadium}.`);

  for (const tick of ticks) {
    if (tick.minute === 45 && !tick.addedTime) {
      createEvent(events, tick, 'half_time', home, `Intervalo: ${home.team.shortName} ${home.score}–${away.score} ${away.team.shortName}.`);
    }
    if (tick.addedTime === 1) {
      createEvent(events, tick, 'added_time', home, `Tempo adicional${tick.minute === 45 ? ' da primeira parte' : ''}.`);
    }

    for (const [attacking, defending] of [
      [home, away],
      [away, home],
    ] as const) {
      generateShots(tick, attacking, defending, events, rng, scores);
      generateFoul(tick, attacking === home ? away : home, attacking, events, rng, scores);
      generateCorner(tick, attacking, events, rng);
      generateSubstitution(tick, attacking, events, rng);
      generateInjury(tick, attacking, events, rng);
    }
  }

  const possessionHome = Math.round(
    clamp(50 + (home.possessionWeight - away.possessionWeight) * 0.42 + rng.range(-2.5, 2.5), 30, 70),
  );
  const stats = deriveStats(events, possessionHome, input.home, input.away);
  const lastTick = ticks[ticks.length - 1]!;
  createEvent(
    events,
    lastTick,
    'full_time',
    home,
    `Fim de jogo: ${input.home.shortName} ${home.score}–${away.score} ${input.away.shortName}.`,
  );

  const attendance = Math.round(
    clamp(
      (input.home.stadium.toLowerCase().includes('estádio') ? 18000 : 14000) +
        (home.attack + away.attack - 140) * 120 +
        rng.range(-2500, 3500),
      3500,
      65000,
    ),
  );

  return {
    id: input.id ?? `match-${input.home.id}-${input.away.id}-${seed.toString(36)}`,
    homeTeamId: input.home.id,
    awayTeamId: input.away.id,
    homeScore: stats.home.goals,
    awayScore: stats.away.goals,
    stats,
    events,
    manOfTheMatch: selectManOfTheMatch(home, away, scores, rng),
    attendance,
    seed,
    playedAt:
      input.playedAt ??
      (input.seed !== undefined
        ? new Date(1735689600000 + (seed % 100000000) * 1000).toISOString()
        : new Date().toISOString()),
    competitionId: input.competitionId,
    competitionName: input.competitionName,
    round: input.round,
    stage: input.stage,
    venue,
  };
}

export function matchClockText(minute: number, addedTime?: number): string {
  return addedTime ? `${minute}+${addedTime}'` : `${minute}'`;
}

export function getGoalEvents(match: MatchResult): MatchEvent[] {
  return match.events.filter((event) => event.goal === true);
}
