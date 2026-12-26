import { useCallback, useEffect, useState } from 'react';
import {
  createCompetitionWithFixtures,
  deleteCompetition,
  deleteMatch,
  deleteTeam,
  ensureSeeded,
  exportBackup,
  importBackup,
  readAll,
  resetDatabase,
  saveCompetitionProgress,
  saveSimulatedMatch,
  saveTeam,
  type AppData,
} from '../core/storage/db';
import type { Competition, Fixture } from '../core/simulation/competition';
import type { MatchResult, Team } from '../core/simulation/types';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

const emptyData: AppData = { teams: [], competitions: [], fixtures: [], matches: [] };

export function useAppData() {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const refresh = useCallback(async () => {
    setData(await readAll());
  }, []);

  useEffect(() => {
    let active = true;
    ensureSeeded()
      .then((loaded) => {
        if (active) {
          setData(loaded);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Falha ao carregar dados locais.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const run = useCallback(
    async (operation: () => Promise<void>, successMessage?: string) => {
      try {
        await operation();
        await refresh();
        if (successMessage) notify(successMessage);
      } catch (cause) {
        notify(cause instanceof Error ? cause.message : 'Erro inesperado.', 'error');
        throw cause;
      }
    },
    [notify, refresh],
  );

  return {
    data,
    loading,
    error,
    toast,
    notify,
    dismissToast: () => setToast(null),
    actions: {
      upsertTeam: (team: Team) => run(() => saveTeam(team), 'Equipa guardada.'),
      removeTeam: (id: string) => run(() => deleteTeam(id), 'Equipa eliminada.'),
      createCompetition: (competition: Competition, fixtures: Fixture[]) =>
        run(() => createCompetitionWithFixtures(competition, fixtures), 'Competição criada.'),
      removeCompetition: (id: string) => run(() => deleteCompetition(id), 'Competição eliminada.'),
      recordMatch: (match: MatchResult, fixture?: Fixture, competition?: Competition) =>
        run(() => saveSimulatedMatch(match, fixture, competition), 'Resultado guardado.'),
      recordCompetitionProgress: (matches: MatchResult[], fixtures: Fixture[], competition: Competition) =>
        run(() => saveCompetitionProgress(matches, fixtures, competition), 'Jornada simulada.'),
      removeMatch: (id: string) => run(() => deleteMatch(id), 'Jogo eliminado.'),
      exportBackup,
      importBackup: (raw: string) => run(async () => { setData(await importBackup(raw)); }, 'Backup restaurado.'),
      resetData: () => run(async () => { setData(await resetDatabase()); }, 'Dados repostos.'),
      refresh,
    },
  };
}

export type AppController = ReturnType<typeof useAppData>;
