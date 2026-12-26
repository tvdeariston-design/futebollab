import Dexie, { type Table } from 'dexie';
import { createSeedTeams } from '../simulation/defaults';
import type { Competition, Fixture } from '../simulation/competition';
import type { MatchResult, Team } from '../simulation/types';

export interface BackupPayload {
  app: 'futebollab';
  version: 1;
  exportedAt: string;
  teams: Team[];
  competitions: Competition[];
  fixtures: Fixture[];
  matches: MatchResult[];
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
    for (const competition of competitions) {
      if (!competition.teamIds.includes(teamId)) continue;
      await db.competitions.put({
        ...competition,
        teamIds: competition.teamIds.filter((id) => id !== teamId),
      });
    }
    const fixtures = await db.fixtures.toArray();
    for (const fixture of fixtures) {
      if (fixture.homeTeamId === teamId || fixture.awayTeamId === teamId) {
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
  const data = await readAll();
  const payload: BackupPayload = {
    app: 'futebollab',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackup(raw: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Ficheiro JSON inválido.');
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as Partial<BackupPayload>).app !== 'futebollab' ||
    !Array.isArray((parsed as Partial<BackupPayload>).teams) ||
    !Array.isArray((parsed as Partial<BackupPayload>).competitions) ||
    !Array.isArray((parsed as Partial<BackupPayload>).fixtures) ||
    !Array.isArray((parsed as Partial<BackupPayload>).matches)
  ) {
    throw new Error('Backup do FutebolLab inválido ou incompatível.');
  }
  return parsed as BackupPayload;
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
  return readAll();
}
