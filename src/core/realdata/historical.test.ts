import { describe, expect, it } from 'vitest';
import { buildSeasonLabel, checksumLite, monthKeysForSeason, snapshotChecksum, validateMatches } from './historical';
import type { RealMatch } from './types';

function mk(id: string, date: string, status: RealMatch['status'], hs?: number, as?: number): RealMatch {
  return {
    id, leagueCode: 'eng.1', leagueName: 'Premier League', season: 2024, date, status, statusDetail: 'FT',
    home: { id: '1', name: 'A', shortName: 'A', abbreviation: 'AAA' },
    away: { id: '2', name: 'B', shortName: 'B', abbreviation: 'BBB' },
    homeScore: hs, awayScore: as,
  };
}

describe('historical snapshot validation', () => {
  it('validates finished matches and detects duplicates/invalid scores', () => {
    const matches = [mk('m1', '2024-08-10T12:00:00Z', 'post', 2, 1), mk('m1', '2024-08-11T12:00:00Z', 'post', 1, 0)];
    const res = validateMatches(matches, { leagueCode: 'eng.1', season: 2024 });
    expect(res.ok).toBe(false);
    expect(res.stats.duplicates).toBe(1);
  });

  it('rejects invalid score on finished match', () => {
    const res = validateMatches([mk('m2', '2024-08-10T12:00:00Z', 'post', undefined, 1)], { leagueCode: 'eng.1', season: 2024 });
    expect(res.ok).toBe(false);
    expect(res.stats.invalidScores).toBe(1);
  });

  it('computes stable checksum and season helpers', () => {
    const a = mk('m1', '2024-08-10T12:00:00Z', 'post', 2, 1);
    const b = mk('m2', '2024-08-11T12:00:00Z', 'post', 0, 0);
    const c1 = snapshotChecksum({ leagueCode: 'eng.1', season: 2024, matches: [a,b] });
    const c2 = snapshotChecksum({ leagueCode: 'eng.1', season: 2024, matches: [b,a] });
    expect(c1).toBe(c2);
    expect(checksumLite('abc')).toBe(checksumLite('abc'));
    expect(buildSeasonLabel(2024)).toBe('2024/25');
    expect(monthKeysForSeason(2024)[0]).toBe('202408');
    expect(monthKeysForSeason(2024).at(-1)).toBe('202505');
  });
});
