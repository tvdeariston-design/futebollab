import Dexie, { type Table } from 'dexie';
import { createSeedTeams } from '../simulation/defaults';
import type { Competition, Fixture } from '../simulation/competition';
import type { MatchResult, Team } from '../simulation/types';
import type { PredictionRecord, SavedSlip } from '../slip/model';
import { clearSlipsData, listPredictions, listSlips, savePredictions, saveSlip } from './realStorage';

export interface BackupPayload {
  app: 'futebollab';
  version: 1;
  exportedAt: string;
  teams: Team[];
  competitions: Competition[];
  fixtures: Fixture[];
  matches: MatchResult[];
  slips?: SavedSlip[];
  predictions?: PredictionRecord[];
}

class FutebolLabDatabase extends Dexie {
  teams!: Table<Team, string>;
  competitions!: Table<Competition, string>;
  fixtures!: Table<Fixture, string>;
  matches!: Table<MatchResult, string>;

  constructor() {
    super('futebollab');
    this.version(1).stores({
      teams: 'id, name',
      competitions: 'id, name, format, status',
      fixtures: 'id, competitionId, round, played',
      matches: 'id, playedAt, competitionId',
    });
  }
}

export const db = new FutebolLabDatabase();

export interface AppData {
  teams: Team[];
  competitions: Competition[];
  fixtures: Fixture[];
  matches: MatchResult[];
}

export async function readAll(): Promise<AppData> {
  const [teams, competitions, fixtures, matches] = await Promise.all([
    db.teams.toArray(),
    db.competitions.toArray(),
    db.fixtures.toArray(),
    db.matches.toArray(),
  ]);
  return {
    teams: teams.sort((a, b) => a.name.localeCompare(b.name, 'pt')),
    competitions: competitions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    fixtures: fixtures.sort((a, b) => a.round - b.round || a.id.localeCompare(b.id)),
    matches: matches.sort((a, b) => b.playedAt.localeCompare(a.playedAt)),
  };
}

export async function ensureSeeded(): Promise<AppData> {
  const count = await db.teams.count();
  if (count === 0) {
    await db.teams.bulkAdd(createSeedTeams());
  }
  return readAll();
}

export async function saveTeam(team: Team): Promise<void> {
  await db.teams.put(team);
}

export async function deleteTeam(teamId: string): Promise<void> {
  await db.transaction('rw', db.teams, db.competitions, db.fixtures, async () => {
    await db.teams.delete(teamId);
    const competitions = await db.competitions.toArray();
    const removedCompetitions: string[] = [];
    for (const competition of competitions) {
      if (!competition.teamIds.includes(teamId)) continue;
      const teamIds = competition.teamIds.filter((id) => id !== teamId);
      if (teamIds.length < 2) {
        await db.competitions.delete(competition.id);
        removedCompetitions.push(competition.id);
      } else {
        await db.competitions.put({
          ...competition,
          teamIds,
          championTeamId: competition.championTeamId === teamId ? undefined : competition.championTeamId,
        });
      }
    }
    const fixtures = await db.fixtures.toArray();
    for (const fixture of fixtures) {
      if (
        fixture.homeTeamId === teamId ||
        fixture.awayTeamId === teamId ||
        removedCompetitions.includes(fixture.competitionId)
      ) {
        await db.fixtures.delete(fixture.id);
      }
    }
  });
}

export async function createCompetitionWithFixtures(
  competition: Competition,
  fixtures: Fixture[],
): Promise<void> {
  await db.transaction('rw', db.competitions, db.fixtures, async () => {
    await db.competitions.put(competition);
    await db.fixtures.bulkPut(fixtures.map((fixture) => ({ ...fixture, competitionId: competition.id })));
  });
}

export async function deleteCompetition(competitionId: string): Promise<void> {
  await db.transaction('rw', db.competitions, db.fixtures, async () => {
    await db.competitions.delete(competitionId);
    await db.fixtures.where('competitionId').equals(competitionId).delete();
  });
}

export async function saveSimulatedMatch(
  match: MatchResult,
  fixture?: Fixture,
  competition?: Competition,
): Promise<void> {
  await db.transaction('rw', db.matches, db.fixtures, db.competitions, async () => {
    await db.matches.put(match);
    if (fixture) {
      await db.fixtures.put(fixture);
    }
    if (competition) {
      await db.competitions.put(competition);
    }
  });
}

export async function saveCompetitionProgress(
  matches: MatchResult[],
  fixtures: Fixture[],
  competition: Competition,
): Promise<void> {
  await db.transaction('rw', db.matches, db.fixtures, db.competitions, async () => {
    if (matches.length > 0) await db.matches.bulkPut(matches);
    await db.fixtures.bulkPut(fixtures);
    await db.competitions.put(competition);
  });
}

export async function deleteMatch(matchId: string): Promise<void> {
  await db.matches.delete(matchId);
}

export async function exportBackup(): Promise<string> {
  const [data, slips, predictions] = await Promise.all([readAll(), listSlips(), listPredictions()]);
  const payload: BackupPayload = {
    app: 'futebollab',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
    slips,
    predictions,
  };
  return JSON.stringify(payload, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertEntities<T>(value: unknown, fields: readonly string[], label: string): T[] {
  if (!Array.isArray(value)) throw new Error('Backup do FutebolLab inválido ou incompatível.');
  for (const item of value) {
    if (!isRecord(item) || fields.some((field) => item[field] === undefined)) {
      throw new Error(`Backup do FutebolLab inválido: ${label} malformado.`);
    }
  }
  return value as T[];
}

export function parseBackup(raw: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Ficheiro JSON inválido.');
  }
  if (!isRecord(parsed) || parsed.app !== 'futebollab') {
    throw new Error('Backup do FutebolLab inválido ou incompatível.');
  }
  const teams = assertEntities<Team>(parsed.teams, ['id', 'name', 'shortName', 'attributes', 'players'], 'equipas');
  const competitions = assertEntities<Competition>(
    parsed.competitions,
    ['id', 'name', 'format', 'teamIds', 'status'],
    'competições',
  );
  const fixtures = assertEntities<Fixture>(
    parsed.fixtures,
    ['id', 'competitionId', 'round', 'stage', 'played'],
    'calendário',
  );
  const matches = assertEntities<MatchResult>(
    parsed.matches,
    ['id', 'homeTeamId', 'awayTeamId', 'homeScore', 'awayScore', 'playedAt', 'events'],
    'jogos',
  );
  for (const team of teams) {
    if (!isRecord(team.attributes) || !Array.isArray(team.players)) {
      throw new Error('Backup do FutebolLab inválido: equipas malformadas.');
    }
  }
  for (const competition of competitions) {
    if (!Array.isArray(competition.teamIds)) {
      throw new Error('Backup do FutebolLab inválido: competições malformadas.');
    }
  }
  for (const match of matches) {
    if (!Array.isArray(match.events)) {
      throw new Error('Backup do FutebolLab inválido: jogos malformados.');
    }
  }
  const slips = parsed.slips === undefined
    ? undefined
    : assertEntities<SavedSlip>(parsed.slips, ['id', 'name', 'createdAt', 'selections', 'jointAdjusted', 'status'], 'boletins');
  const predictions = parsed.predictions === undefined
    ? undefined
    : assertEntities<PredictionRecord>(parsed.predictions, ['id', 'slipId', 'matchId', 'marketId', 'probability', 'resolved'], 'previsões');
  return {
    app: 'futebollab',
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    teams,
    competitions,
    fixtures,
    matches,
    ...(slips ? { slips } : {}),
    ...(predictions ? { predictions } : {}),
  };
}

export async function importBackup(raw: string): Promise<AppData> {
  const payload = parseBackup(raw);
  await db.transaction('rw', db.teams, db.competitions, db.fixtures, db.matches, async () => {
    await Promise.all([
      db.teams.clear(),
      db.competitions.clear(),
      db.fixtures.clear(),
      db.matches.clear(),
    ]);
    if (payload.teams.length > 0) await db.teams.bulkAdd(payload.teams);
    if (payload.competitions.length > 0) await db.competitions.bulkAdd(payload.competitions);
    if (payload.fixtures.length > 0) await db.fixtures.bulkAdd(payload.fixtures);
    if (payload.matches.length > 0) await db.matches.bulkAdd(payload.matches);
  });
  await clearSlipsData();
  if (payload.slips?.length) await Promise.all(payload.slips.map((slip) => saveSlip(slip)));
  if (payload.predictions?.length) await savePredictions(payload.predictions);
  return readAll();
}

export async function resetDatabase(): Promise<AppData> {
  await db.transaction('rw', db.teams, db.competitions, db.fixtures, db.matches, async () => {
    await Promise.all([
      db.teams.clear(),
      db.competitions.clear(),
      db.fixtures.clear(),
      db.matches.clear(),
    ]);
    await db.teams.bulkAdd(createSeedTeams());
  });
  await clearSlipsData();
  return readAll();
}
