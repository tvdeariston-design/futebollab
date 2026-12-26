import { createRng, randomSeed } from './rng';
import { simulateMatch } from './engine';
import type { MatchInput, MatchResult } from './types';

export type CompetitionFormat = 'league' | 'cup' | 'tournament';

export interface Competition {
  id: string;
  name: string;
  format: CompetitionFormat;
  teamIds: string[];
  legs: 1 | 2;
  createdAt: string;
  status: 'active' | 'finished';
  championTeamId?: string;
}

export interface Fixture {
  id: string;
  competitionId: string;
  round: number;
  stage: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  matchId?: string;
  homeScore?: number;
  awayScore?: number;
  homePenalties?: number;
  awayPenalties?: number;
  played: boolean;
  autoAdvance?: boolean;
}

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: ('V' | 'E' | 'D')[];
}

const BYE = '__BYE__';

export function generateRoundRobin(teamIds: readonly string[], legs: 1 | 2 = 2): Fixture[] {
  if (teamIds.length < 2) return [];
  const teams = [...teamIds];
  if (teams.length % 2 !== 0) teams.push(BYE);

  const rounds: [string, string][][] = [];
  const rotating = teams.slice(1);
  const fixed = teams[0]!;

  for (let round = 0; round < teams.length - 1; round += 1) {
    const pairs: [string, string][] = [];
    for (let i = 1; i <= Math.floor(rotating.length / 2); i += 1) {
      const first = rotating[i]!;
      const second = rotating[rotating.length - i]!;
      pairs.push(round % 2 === 0 ? [second, first] : [first, second]);
    }
    rounds.push(round % 2 === 0 ? [[rotating[0]!, fixed], ...pairs] : [[fixed, rotating[0]!], ...pairs]);
    rotating.unshift(rotating.pop()!);
  }

  const fixtures: Fixture[] = [];
  const addFixtures = (pairs: [string, string][], roundNumber: number, reversed: boolean) => {
    for (const [rawHome, rawAway] of pairs) {
      if (rawHome === BYE || rawAway === BYE) continue;
      const [homeTeamId, awayTeamId] = reversed ? [rawAway, rawHome] : [rawHome, rawAway];
      fixtures.push({
        id: `fx-${roundNumber}-${homeTeamId}-${awayTeamId}`,
        competitionId: '',
        round: roundNumber,
        stage: `Jornada ${roundNumber}`,
        homeTeamId,
        awayTeamId,
        played: false,
      });
    }
  };

  rounds.forEach((pairs, index) => addFixtures(pairs, index + 1, false));
  if (legs === 2) {
    const total = rounds.length;
    rounds.forEach((pairs, index) => addFixtures(pairs, total + index + 1, true));
  }
  return fixtures;
}

function cupStageName(teamCount: number): string {
  if (teamCount === 2) return 'Final';
  if (teamCount === 4) return 'Meias-finais';
  if (teamCount === 8) return 'Quartos de final';
  if (teamCount === 16) return 'Oitavos de final';
  if (teamCount === 32) return '16 avos de final';
  return `Fase de ${teamCount} equipas`;
}

export function generateCupBracket(teamIds: readonly string[], competitionId = ''): Fixture[] {
  if (teamIds.length < 2) return [];
  let slots = teamIds.length;
  let size = 1;
  while (size < slots) size *= 2;

  const seeded = [...teamIds];
  let byes = size - seeded.length;
  const firstRoundEntries: (string | null)[] = [];
  let cursor = 0;
  for (let i = 0; i < size; i += 1) {
    if (i % 2 === 0 && byes > 0) {
      firstRoundEntries.push(seeded[cursor++] ?? null);
      byes -= 1;
    } else {
      firstRoundEntries.push(seeded[cursor++] ?? null);
    }
  }

  const fixtures: Fixture[] = [];
  let round = 1;
  let current = firstRoundEntries;

  while (current.length > 1) {
    const next: (string | null)[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const homeTeamId = current[i] ?? null;
      const awayTeamId = current[i + 1] ?? null;
      if (homeTeamId && awayTeamId) {
        fixtures.push({
          id: `cup-r${round}-m${i / 2}`,
          competitionId,
          round,
          stage: cupStageName(current.length),
          homeTeamId,
          awayTeamId,
          played: false,
        });
        next.push(null);
      } else if (homeTeamId || awayTeamId) {
        const advancing = homeTeamId ?? awayTeamId;
        next.push(advancing);
        fixtures.push({
          id: `cup-r${round}-bye-${i / 2}`,
          competitionId,
          round,
          stage: cupStageName(current.length),
          homeTeamId: advancing,
          awayTeamId: null,
          played: true,
          autoAdvance: true,
        });
      } else {
        fixtures.push({
          id: `cup-r${round}-m${i / 2}`,
          competitionId,
          round,
          stage: cupStageName(current.length),
          homeTeamId: null,
          awayTeamId: null,
          played: false,
        });
        next.push(null);
      }
    }
    current = next;
    round += 1;
  }

  return fixtures;
}

export function emptyStandings(teamIds: readonly string[]): StandingRow[] {
  return teamIds.map((teamId) => ({
    teamId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    form: [],
  }));
}

export function calculateStandings(
  teamIds: readonly string[],
  fixtures: readonly Fixture[],
): StandingRow[] {
  const rows = new Map(teamIds.map((id) => [id, emptyStandings([id])[0]!]));

  for (const fixture of fixtures) {
    if (!fixture.played || fixture.homeScore === undefined || fixture.awayScore === undefined) continue;
    const home = rows.get(fixture.homeTeamId ?? '');
    const away = rows.get(fixture.awayTeamId ?? '');
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += fixture.homeScore;
    home.goalsAgainst += fixture.awayScore;
    away.goalsFor += fixture.awayScore;
    away.goalsAgainst += fixture.homeScore;

    if (fixture.homeScore > fixture.awayScore) {
      home.won += 1;
      home.points += 3;
      home.form.push('V');
      away.lost += 1;
      away.form.push('D');
    } else if (fixture.homeScore < fixture.awayScore) {
      away.won += 1;
      away.points += 3;
      away.form.push('V');
      home.lost += 1;
      home.form.push('D');
    } else {
      home.drawn += 1;
      home.points += 1;
      home.form.push('E');
      away.drawn += 1;
      away.points += 1;
      away.form.push('E');
    }
  }

  return [...rows.values()]
    .map((row) => ({ ...row, goalDifference: row.goalsFor - row.goalsAgainst, form: row.form.slice(-5) }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.teamId.localeCompare(b.teamId),
    );
}

export function getFixtureWinner(fixture: Fixture): string | null {
  if (!fixture.played || fixture.homeTeamId === null || fixture.awayTeamId === null) return null;
  if (fixture.homeScore === undefined || fixture.awayScore === undefined) return null;
  if (fixture.homeScore > fixture.awayScore) return fixture.homeTeamId;
  if (fixture.awayScore > fixture.homeScore) return fixture.awayTeamId;
  if (fixture.homePenalties !== undefined && fixture.awayPenalties !== undefined) {
    return fixture.homePenalties > fixture.awayPenalties ? fixture.homeTeamId : fixture.awayTeamId;
  }
  return null;
}

export function propagateCupWinners(fixtures: Fixture[]): Fixture[] {
  const rounds = [...new Set(fixtures.map((fixture) => fixture.round))].sort((a, b) => a - b);
  const updated = fixtures.map((fixture) => ({ ...fixture }));

  for (let index = 0; index < rounds.length - 1; index += 1) {
    const currentRound = updated.filter((fixture) => fixture.round === rounds[index]);
    const nextRound = updated.filter((fixture) => fixture.round === rounds[index + 1]);
    const winners: (string | null)[] = [];

    for (const fixture of currentRound) {
      if (!fixture.played) return updated;
      winners.push(fixture.homeTeamId && fixture.awayTeamId ? getFixtureWinner(fixture) : fixture.homeTeamId);
    }

    let winnerIndex = 0;
    for (const fixture of nextRound) {
      if (fixture.homeTeamId === null) fixture.homeTeamId = winners[winnerIndex++] ?? null;
      if (fixture.awayTeamId === null) fixture.awayTeamId = winners[winnerIndex++] ?? null;
    }
  }

  return updated;
}

export function simulateKnockoutMatch(input: MatchInput): MatchResult {
  const result = simulateMatch(input);
  if (result.homeScore !== result.awayScore) return result;

  const rng = createRng((input.seed ?? randomSeed()) ^ 0x9e3779b9);
  const homeAdvantage = (input.home.attributes.finishing + input.home.attributes.organization -
    (input.away.attributes.finishing + input.away.attributes.organization)) * 0.004;
  let homePenalties = 0;
  let awayPenalties = 0;

  for (let kick = 0; kick < 5; kick += 1) {
    if (rng.chance(clamp(0.75 + homeAdvantage, 0.6, 0.88))) homePenalties += 1;
    if (rng.chance(clamp(0.75 - homeAdvantage, 0.6, 0.88))) awayPenalties += 1;
  }
  while (homePenalties === awayPenalties) {
    if (rng.chance(0.75 + homeAdvantage)) homePenalties += 1;
    if (rng.chance(0.75 - homeAdvantage)) awayPenalties += 1;
  }

  const winner = homePenalties > awayPenalties ? input.home.shortName : input.away.shortName;
  result.homePenalties = homePenalties;
  result.awayPenalties = awayPenalties;
  result.events.push({
    id: `ev-shootout-${result.events.length + 1}`,
    minute: 90,
    addedTime: 6,
    type: 'full_time',
    teamId: homePenalties > awayPenalties ? input.home.id : input.away.id,
    description: `Desempate por penáltis: ${input.home.shortName} ${homePenalties}–${awayPenalties} ${input.away.shortName}. Vence ${winner}.`,
  });
  return result;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
