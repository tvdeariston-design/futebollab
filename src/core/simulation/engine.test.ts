import { describe, expect, it } from 'vitest';
import { createSeedTeams } from './defaults';
import { deriveStats, simulateMatch } from './engine';

const [home, away, third] = createSeedTeams();

describe('motor de simulação', () => {
  it('produz resultado determinístico para a mesma seed', () => {
    const a = simulateMatch({ home: home!, away: away!, seed: 12345 });
    const b = simulateMatch({ home: home!, away: away!, seed: 12345 });
    expect(a).toEqual(b);
  });

  it('gera resultados diferentes com seeds diferentes', () => {
    const a = simulateMatch({ home: home!, away: away!, seed: 1 });
    const b = simulateMatch({ home: home!, away: away!, seed: 99991 });
    expect(a.events).not.toEqual(b.events);
  });

  it('rejeita jogos entre a mesma equipa', () => {
    expect(() => simulateMatch({ home: home!, away: home! })).toThrow();
  });

  it('mantém estatísticas consistentes com os acontecimentos', () => {
    const match = simulateMatch({ home: home!, away: away!, seed: 4242 });
    const expected = deriveStats(match.events, match.stats.home.possession, home!, away!);
    expect(match.stats).toEqual(expected);
    expect(match.homeScore).toBe(match.stats.home.goals);
    expect(match.awayScore).toBe(match.stats.away.goals);
    expect(match.stats.home.possession + match.stats.away.possession).toBe(100);
    expect(match.stats.home.shotsOnTarget).toBeLessThanOrEqual(match.stats.home.shots);
    expect(match.stats.away.shotsOnTarget).toBeLessThanOrEqual(match.stats.away.shots);
    expect(match.events.some((event) => event.type === 'kickoff')).toBe(true);
    expect(match.events.some((event) => event.type === 'half_time')).toBe(true);
    expect(match.events.some((event) => event.type === 'full_time')).toBe(true);
    expect(match.events.some((event) => event.type === 'added_time')).toBe(true);
    expect(match.manOfTheMatch.playerName.length).toBeGreaterThan(0);
  });

  it('produz médias credíveis em 200 simulações', () => {
    const runs = Array.from({ length: 200 }, (_, index) =>
      simulateMatch({ home: home!, away: away!, seed: 1000 + index }),
    );
    const avg = (fn: (match: (typeof runs)[number]) => number) =>
      runs.reduce((sum, match) => sum + fn(match), 0) / runs.length;

    const homeGoals = avg((m) => m.homeScore);
    const awayGoals = avg((m) => m.awayScore);
    const shots = avg((m) => m.stats.home.shots + m.stats.away.shots);
    const onTarget = avg((m) => m.stats.home.shotsOnTarget + m.stats.away.shotsOnTarget);
    const xg = avg((m) => m.stats.home.xG + m.stats.away.xG);
    const corners = avg((m) => m.stats.home.corners + m.stats.away.corners);
    const fouls = avg((m) => m.stats.home.fouls + m.stats.away.fouls);
    const cards = avg((m) => m.stats.home.yellowCards + m.stats.away.yellowCards);

    expect(homeGoals).toBeGreaterThan(0.9);
    expect(homeGoals).toBeLessThan(3.2);
    expect(awayGoals).toBeGreaterThan(0.6);
    expect(awayGoals).toBeLessThan(2.8);
    expect(homeGoals).toBeGreaterThan(awayGoals);
    expect(shots).toBeGreaterThan(14);
    expect(shots).toBeLessThan(36);
    expect(onTarget).toBeGreaterThan(5);
    expect(onTarget).toBeLessThan(shots);
    expect(xg).toBeGreaterThan(1.5);
    expect(xg).toBeLessThan(5.5);
    expect(corners).toBeGreaterThan(2);
    expect(corners).toBeLessThan(16);
    expect(fouls).toBeGreaterThan(8);
    expect(fouls).toBeLessThan(38);
    expect(cards).toBeGreaterThan(0.5);
    expect(cards).toBeLessThan(8);
  });

  it('favorece equipas com atributos superiores ao longo de muitas simulações', () => {
    let strongWins = 0;
    for (let seed = 0; seed < 120; seed += 1) {
      const match = simulateMatch({ home: third!, away: home!, seed });
      if (match.awayScore > match.homeScore) strongWins += 1;
    }
    expect(strongWins).toBeGreaterThan(60);
  });

  it('gera cartões, lesões, penáltis e substituições ao longo de muitas simulações', () => {
    let yellows = 0;
    let reds = 0;
    let penalties = 0;
    let injuries = 0;
    let substitutions = 0;

    for (let seed = 0; seed < 120; seed += 1) {
      const match = simulateMatch({ home: home!, away: away!, seed });
      yellows += match.stats.home.yellowCards + match.stats.away.yellowCards;
      reds += match.stats.home.redCards + match.stats.away.redCards;
      penalties += match.stats.home.penalties + match.stats.away.penalties;
      injuries += match.events.filter((event) => event.type === 'injury').length;
      substitutions += match.events.filter((event) => event.type === 'substitution').length;
    }

    expect(yellows).toBeGreaterThan(50);
    expect(reds).toBeGreaterThan(0);
    expect(penalties).toBeGreaterThan(0);
    expect(injuries).toBeGreaterThan(0);
    expect(substitutions).toBeGreaterThan(100);
  });
});
