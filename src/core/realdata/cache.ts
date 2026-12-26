import Dexie, { type Table } from 'dexie';
import type { RealMatch, RealStandings, RealSnapshot } from './types';

export interface CachedLeagueData {
  key: string;
  leagueCode: string;
  fetchedAt: string;
  matches: RealMatch[];
  standings: RealStandings | null;
}

export interface CachedSnapshot {
  key: string;
  fetchedAt: string;
  snapshot: RealSnapshot;
}

class RealDataCache extends Dexie {
  leagues!: Table<CachedLeagueData, string>;
  snapshots!: Table<CachedSnapshot, string>;

  constructor() {
    super('futebollab-realdata');
    this.version(1).stores({
      leagues: 'key, leagueCode, fetchedAt',
      snapshots: 'key, fetchedAt',
    });
  }
}

const db = new RealDataCache();

export async function getCachedLeague(leagueCode: string): Promise<CachedLeagueData | undefined> {
  return db.leagues.get(`league:${leagueCode}`);
}

export async function setCachedLeague(data: CachedLeagueData): Promise<void> {
  await db.leagues.put(data);
}

export async function getCachedSnapshot(): Promise<RealSnapshot | null> {
  const entry = await db.snapshots.get('latest');
  return entry?.snapshot ?? null;
}

export async function setCachedSnapshot(snapshot: RealSnapshot): Promise<void> {
  await db.snapshots.put({ key: 'latest', fetchedAt: snapshot.generatedAt, snapshot });
}

export async function clearRealCache(): Promise<void> {
  await Promise.all([db.leagues.clear(), db.snapshots.clear()]);
}
