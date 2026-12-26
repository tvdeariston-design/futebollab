import { beforeEach, describe, expect, it } from 'vitest';
import {
  createCompetitionWithFixtures,
  deleteCompetition,
  deleteTeam,
  ensureSeeded,
  exportBackup,
  importBackup,
  parseBackup,
  readAll,
  resetDatabase,
  saveSimulatedMatch,
  saveTeam,
} from './db';
import { simulateMatch } from '../simulation/engine';
import { generateRoundRobin, type Competition } from '../simulation/competition';
import { createTeam } from '../simulation/defaults';

describe('armazenamento persistente', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('semear equipas iniciais uma única vez', async () => {
    const first = await ensureSeeded();
    const second = await ensureSeeded();
    expect(first.teams.length).toBe(8);
    expect(second.teams.length).toBe(8);
  });

  it('cria, edita e elimina equipas', async () => {
    const team = createTeam({ name: 'Clube Teste', shortName: 'TST', primaryColor: '#39ff88', secondaryColor: '#000000', stadium: 'Arena Teste', attributes: { attack: 70, defense: 70, midfield: 70, speed: 70, finishing: 70, organization: 70, form: 55 }, formation: '4-3-3', tactic: 'equilibrado' });
    await saveTeam(team);
    expect((await readAll()).teams.some((item) => item.id === team.id)).toBe(true);
    await saveTeam({ ...team, name: 'Clube Editado' });
    expect((await readAll()).teams.find((item) => item.id === team.id)?.name).toBe('Clube Editado');
    await deleteTeam(team.id);
    expect((await readAll()).teams.some((item) => item.id === team.id)).toBe(false);
  });

  it('guarda competição, calendário e resultado de jogo', async () => {
    const teams = (await ensureSeeded()).teams;
    const competition: Competition = {
      id: 'comp-test',
      name: 'Liga Teste',
      format: 'league',
      teamIds: teams.slice(0, 4).map((team) => team.id),
      legs: 1,
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    const fixtures = generateRoundRobin(competition.teamIds, 1).map((fixture) => ({ ...fixture, competitionId: competition.id }));
    await createCompetitionWithFixtures(competition, fixtures);

    const pair = fixtures.find(
      (item) =>
        (item.homeTeamId === teams[0]!.id && item.awayTeamId === teams[1]!.id) ||
        (item.homeTeamId === teams[1]!.id && item.awayTeamId === teams[0]!.id),
    )!;
    const home = teams.find((team) => team.id === pair.homeTeamId)!;
    const away = teams.find((team) => team.id === pair.awayTeamId)!;
    const match = simulateMatch({ home, away, seed: 77 });
    const fixture = pair;
    await saveSimulatedMatch(
      match,
      { ...fixture, played: true, homeScore: match.homeScore, awayScore: match.awayScore, matchId: match.id },
      { ...competition, status: 'finished', championTeamId: teams[0]!.id },
    );

    const data = await readAll();
    expect(data.competitions).toHaveLength(1);
    expect(data.competitions[0]?.championTeamId).toBe(teams[0]!.id);
    expect(data.fixtures.filter((item) => item.played)).toHaveLength(1);
    expect(data.matches).toHaveLength(1);

    await deleteCompetition(competition.id);
    expect((await readAll()).fixtures).toHaveLength(0);
  });

  it('elimina competição e remove equipa de competições e calendário', async () => {
    const teams = (await ensureSeeded()).teams;
    const competition: Competition = {
      id: 'comp-cleanup',
      name: 'Taça Teste',
      format: 'cup',
      teamIds: teams.slice(0, 4).map((team) => team.id),
      legs: 1,
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    const fixtures = generateRoundRobin(competition.teamIds, 1).map((fixture) => ({ ...fixture, competitionId: competition.id }));
    await createCompetitionWithFixtures(competition, fixtures);
    await deleteTeam(teams[0]!.id);

    const data = await readAll();
    expect(data.competitions[0]?.teamIds).not.toContain(teams[0]!.id);
    expect(data.fixtures.some((item) => item.homeTeamId === teams[0]!.id || item.awayTeamId === teams[0]!.id)).toBe(false);
  });

  it('exporta e importa backup completo', async () => {
    const teams = (await ensureSeeded()).teams;
    const match = simulateMatch({ home: teams[0]!, away: teams[1]!, seed: 12 });
    await saveSimulatedMatch(match);
    const backup = await exportBackup();
    expect(parseBackup(backup).matches).toHaveLength(1);

    await resetDatabase();
    expect((await readAll()).matches).toHaveLength(0);
    await importBackup(backup);
    expect((await readAll()).matches).toHaveLength(1);
    expect(() => parseBackup('{"app":"outro"}')).toThrow();
    expect(() => parseBackup('invalid')).toThrow();
  });
});
