import { beforeEach, describe, expect, it, vi } from 'vitest';
import scoreboardFixture from './fixtures/eng1-scoreboard.json';
import standingsFixture from './fixtures/eng1-standings.json';
import { clearRealCache, getCachedLeague, setCachedLeague } from './cache';
import { deriveTeamForm, loadRealData, parseScoreboard, parseStandings, parseSummaryStats } from './espn';
import type { RealMatch } from './types';

describe('dados reais ESPN', () => {
  beforeEach(async () => {
    await clearRealCache();
    vi.restoreAllMocks();
  });

  it('analisa scoreboard real sem inventar resultados', () => {
    const { matches, season } = parseScoreboard(scoreboardFixture, 'eng.1');
    expect(season).toBe(2026);
    expect(matches.length).toBe(10);
    const upcoming = matches.find((match) => match.status === 'pre');
    expect(upcoming).toBeDefined();
    expect(upcoming?.homeScore).toBeUndefined();
    expect(upcoming?.awayScore).toBeUndefined();
    expect(upcoming?.home.logo).toMatch(/^https:/);
    const finished = matches.find((match) => match.status === 'post');
    expect(finished?.homeScore).toBeTypeOf('number');
    expect(finished?.awayScore).toBeTypeOf('number');
  });

  it('analisa classificação real e estatísticas de resumo', () => {
    const standings = parseStandings(standingsFixture, 'eng.1');
    expect(standings?.rows).toHaveLength(20);
    expect(standings?.rows[0]?.teamId).toBeTruthy();
    expect(standings?.rows[0]?.goalsFor).toBeGreaterThan(0);
    expect(standings?.rows[0]?.played).toBeGreaterThan(0);
    const stats = parseSummaryStats({
      boxscore: {
        teams: [
          { statistics: [{ label: 'Possession', displayValue: '61.1' }, { label: 'SHOTS', displayValue: '14' }] },
          { statistics: [{ label: 'Possession', displayValue: '38.9' }, { label: 'SHOTS', displayValue: '8' }] },
        ],
      },
    });
    expect(stats?.possession).toEqual([61.1, 38.9]);
    expect(stats?.shots).toEqual([14, 8]);
  });

  it('ignora eventos incompletos e retorna vazio em payload inválido', () => {
    expect(parseScoreboard({}, 'eng.1').matches).toEqual([]);
    expect(parseStandings({}, 'eng.1')).toBeNull();
    expect(parseSummaryStats({})).toBeUndefined();
    const partial = parseScoreboard(
      {
        events: [
          { id: '1', date: '2026-12-26T15:00Z', competitions: [{ competitors: [{ homeAway: 'home', team: { id: 'a', displayName: 'A' } }] }] },
          { id: '2', date: '2026-12-26T15:00Z', competitions: [{ competitors: [{ homeAway: 'home', team: { id: 'a', displayName: 'A' } }, { homeAway: 'away', team: { id: 'b', displayName: 'B' } }] }] },
        ],
      },
      'eng.1',
    );
    expect(partial.matches).toHaveLength(1);
    expect(partial.matches[0]?.status).toBe('pre');
  });

  it('deriva forma real a partir de resultados concluídos', () => {
    const matches: RealMatch[] = [
      { id: 'm1', home: { id: 'a' }, away: { id: 'b' }, homeScore: 2, awayScore: 1, date: '2026-12-01T15:00Z', status: 'post' },
      { id: 'm2', home: { id: 'b' }, away: { id: 'a' }, homeScore: 1, awayScore: 1, date: '2026-12-08T15:00Z', status: 'post' },
      { id: 'm3', home: { id: 'a' }, away: { id: 'c' }, homeScore: 0, awayScore: 2, date: '2026-12-15T15:00Z', status: 'post' },
    ] as unknown as RealMatch[];
    expect(deriveTeamForm(matches, 'a')).toBe('WDL');
  });

  it('carrega dados em direto e guarda em cache', async () => {
    const fetchImpl = vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () => (url.includes('standings') ? standingsFixture : scoreboardFixture),
    })) as unknown as typeof fetch;
    const data = await loadRealData('eng.1', { fetchImpl, now: new Date('2026-12-26T16:00Z') });
    expect(data.source).toBe('live');
    expect(data.matches.length).toBe(10);
    expect(data.standings?.rows).toHaveLength(20);
    expect((await getCachedLeague('eng.1'))?.matches.length).toBe(10);
  });

  it('usa snapshot real quando a API falha', async () => {
    const cached = {
      key: 'league:eng.1',
      leagueCode: 'eng.1',
      fetchedAt: '2020-01-01T00:00:00.000Z',
      matches: [],
      standings: null,
    };
    await setCachedLeague(cached);
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes('snapshot.json')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            generatedAt: '2026-12-26T12:00:00.000Z',
            source: 'ESPN',
            leagues: {
              'eng.1': {
                fetchedAt: '2026-12-26T12:00:00.000Z',
                matches: parseScoreboard(scoreboardFixture, 'eng.1').matches,
                standings: parseStandings(standingsFixture, 'eng.1'),
              },
            },
          }),
        };
      }
      throw new Error('rede indisponível');
    }) as unknown as typeof fetch;
    const data = await loadRealData('eng.1', { fetchImpl });
    expect(data.source).toBe('snapshot');
    expect(data.warning).toMatch(/snapshot real/);
    expect(data.matches.length).toBe(10);
    expect(data.standings?.rows).toHaveLength(20);
  });

  it('reporta ausência de dados sem inventar resultados', async () => {
    const fetchImpl = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    const data = await loadRealData('eng.1', { fetchImpl, snapshotUrl: './missing.json' });
    expect(data.matches).toEqual([]);
    expect(data.standings).toBeNull();
    expect(data.warning).toMatch(/Sem dados disponíveis/);
  });
});
