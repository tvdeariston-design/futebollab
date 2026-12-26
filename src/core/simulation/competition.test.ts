import { describe, expect, it } from 'vitest';
import { createSeedTeams } from './defaults';
import {
  calculateStandings,
  generateCupBracket,
  generateRoundRobin,
  getFixtureWinner,
  propagateCupWinners,
  simulateKnockoutMatch,
} from './competition';

const teams = createSeedTeams().map((team) => team.id);

describe('competições', () => {
  it('gera calendário round-robin completo sem repetições nem jogos contra si próprio', () => {
    const single = generateRoundRobin(teams.slice(0, 5), 1);
    expect(single).toHaveLength(10);
    expect(new Set(single.map((fixture) => `${fixture.homeTeamId}-${fixture.awayTeamId}`)).size).toBe(10);
    expect(single.every((fixture) => fixture.homeTeamId !== fixture.awayTeamId)).toBe(true);

    const double = generateRoundRobin(teams, 2);
    expect(double).toHaveLength(teams.length * (teams.length - 1));
    expect(double.every((fixture) => fixture.homeTeamId !== fixture.awayTeamId)).toBe(true);
  });

  it('calcula classificação com pontos, diferença e forma', () => {
    const [a, b, c] = teams;
    const fixtures = [
      { id: 'f1', competitionId: 'c', round: 1, stage: 'J1', homeTeamId: a!, awayTeamId: b!, homeScore: 2, awayScore: 0, played: true },
      { id: 'f2', competitionId: 'c', round: 1, stage: 'J1', homeTeamId: c!, awayTeamId: a!, homeScore: 1, awayScore: 1, played: true },
      { id: 'f3', competitionId: 'c', round: 2, stage: 'J2', homeTeamId: b!, awayTeamId: c!, homeScore: 0, awayScore: 3, played: true },
    ];
    const standings = calculateStandings([a!, b!, c!], fixtures);
    expect(standings[0]?.teamId).toBe(c);
    expect(standings[0]?.points).toBe(4);
    expect(standings[0]?.goalDifference).toBe(3);
    expect(standings[0]?.form).toEqual(['E', 'V']);
    expect(standings[2]?.points).toBe(0);
    expect(standings.reduce((sum, row) => sum + row.played, 0)).toBe(6);
  });

  it('gera chave de taça e propaga vencedores até ao campeão', () => {
    const fixtures = generateCupBracket(teams.slice(0, 4), 'cup-1');
    expect(fixtures).toHaveLength(3);
    const semi1 = fixtures.find((fixture) => fixture.round === 1)!;
    const semi2 = fixtures.filter((fixture) => fixture.round === 1)[1]!;
    semi1.homeScore = 2;
    semi1.awayScore = 1;
    semi1.played = true;
    semi2.homeScore = 0;
    semi2.awayScore = 3;
    semi2.played = true;

    const afterSemi = propagateCupWinners(fixtures).map((fixture) => ({ ...fixture }));
    const final = afterSemi.find((fixture) => fixture.round === 2)!;
    expect(final.homeTeamId).toBe(semi1.homeTeamId);
    expect(final.awayTeamId).toBe(semi2.awayTeamId);

    final.homeScore = 1;
    final.awayScore = 1;
    final.homePenalties = 5;
    final.awayPenalties = 4;
    final.played = true;
    expect(getFixtureWinner(final)).toBe(final.homeTeamId);
  });

  it('gera taças válidas de 3 a 9 equipas sem equipas a jogar contra si próprias', () => {
    for (let count = 3; count <= 9; count += 1) {
      const ids = teams.slice(0, count);
      const fixtures = generateCupBracket(ids, 'cup-byes');
      for (const fixture of fixtures) {
        if (fixture.homeTeamId && fixture.awayTeamId) {
          expect(fixture.homeTeamId).not.toBe(fixture.awayTeamId);
        }
      }
      let current = fixtures.map((fixture) => ({ ...fixture }));
      const maxRounds = Math.max(...current.map((fixture) => fixture.round));
      for (let round = 1; round <= maxRounds; round += 1) {
        const roundFixtures = current.filter((fixture) => fixture.round === round);
        for (const fixture of roundFixtures) {
          if (!fixture.played && fixture.homeTeamId && fixture.awayTeamId) {
            fixture.homeScore = 2;
            fixture.awayScore = 1;
            fixture.played = true;
          }
        }
        current = propagateCupWinners(current);
        for (const fixture of current.filter((f) => f.round === round + 1)) {
          if (fixture.homeTeamId && fixture.awayTeamId) {
            expect(fixture.homeTeamId).not.toBe(fixture.awayTeamId);
          }
        }
      }
      const real = current.filter((fixture) => fixture.homeTeamId && fixture.awayTeamId);
      expect(real.every((fixture) => fixture.played)).toBe(true);
      const lastRound = Math.max(...real.map((fixture) => fixture.round));
      const final = real.find((fixture) => fixture.round === lastRound)!;
      expect(getFixtureWinner(final)).toBeTruthy();
    }
  });

  it('resolve empate de taça com desempate por penáltis', () => {
    const all = createSeedTeams();
    let shootoutFound = false;
    for (let seed = 0; seed < 40; seed += 1) {
      const result = simulateKnockoutMatch({ home: all[0]!, away: all[1]!, seed });
      expect(result.homePenalties === undefined || result.homePenalties !== result.awayPenalties).toBe(true);
      if (result.homePenalties !== undefined) shootoutFound = true;
    }
    expect(shootoutFound).toBe(true);
  });
});
