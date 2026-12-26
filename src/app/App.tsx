import { useCallback, useEffect, useState } from 'react';
import { DashboardPage } from '../ui/pages/DashboardPage';
import { RealAnalysisPage } from '../ui/pages/RealAnalysisPage';
import { SlipPage } from '../ui/pages/SlipPage';
import { SettingsPage } from '../ui/pages/SettingsPage';
import { PerformancePage } from '../ui/pages/PerformancePage';
import { TVPage } from '../ui/pages/TVPage';
import { ErrorBoundary } from './ErrorBoundary';
import { useAppData } from './useAppData';
import { useRealData } from './useRealData';
import { useSlip } from './useSlip';
import { readRouteFromHash, navigateTo, routes, type RoutePath } from './routes';

export function App() {
  const controller = useAppData();
  const [route, setRoute] = useState<RoutePath>(readRouteFromHash);

  const realEnabled = route === '/analise' || route === '/boletim';
  const real = useRealData('eng.1', realEnabled);
  const slip = useSlip(realEnabled ? real.data : null);

  const go = useCallback(
    (path: RoutePath) => {
      navigateTo(path);
      setRoute(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [navigateTo, setRoute],
  );

  useEffect(() => {
    const onHashChange = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (controller.toast) {
      const timer = window.setTimeout(() => controller.dismissToast(), 3500);
      return () => window.clearTimeout(timer);
    }
  }, [controller.toast]);

  return (
    <div className="min-h-screen pb-20 lg:pb-0">
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line/80 bg-panel/70 px-4 py-6 lg:flex">
          <button type="button" onClick={() => go('/')} className="mb-8 flex items-center gap-3 text-left">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-neon/40 bg-neon/10 text-neon">
              <div className="h-10 w-10 rounded-xl bg-neon/30 flex items-center justify-center text-neon text-xs font-bold">FL</div>
            </span>
            <span>
              <span className="block text-lg font-black tracking-tight text-white">FutebolLab</span>
              <span className="text-[10px] uppercase tracking-widest text-muted">Simulador de Dados</span>
            </span>
          </button>

          <nav aria-label="Navegação principal" className="flex flex-col gap-1.5">
            {routes.map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active ? 'bg-neon/12 text-neon border border-neon/30' : 'text-muted hover:bg-panel-2 hover:text-white border border-transparent'}
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-xl border border-line bg-ink/50 p-3 text-[11px] text-muted">
            <div className="flex items-center gap-1.5 font-semibold text-neon">
              <span>Modo offline</span>
            </div>
            <p className="mt-1 leading-relaxed">Dados guardados apenas neste dispositivo.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line/80 bg-ink/85 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
            <button type="button" onClick={() => go('/')} className="flex items-center gap-2.5 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-neon/40 bg-neon/10 text-neon">
                <div className="h-9 w-9 rounded-xl bg-neon/30 flex items-center justify-center text-neon text-xs font-bold">FL</div>
              </span>
              <span className="text-base font-black text-white">FutebolLab</span>
            </button>
            <div className="hidden text-xs font-semibold uppercase tracking-widest text-muted lg:block">
              {routes.find((item) => item.path === route)?.label}
            </div>
            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => go('/analise')}
                aria-label="Análise Real"
                aria-current={route === '/analise' ? 'page' : undefined}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                  route === '/analise'
                    ? 'border-neon/40 bg-neon/12 text-neon'
                    : 'border-line bg-panel/80 text-muted'
                }`}
              >
                <span className="text-xs font-bold">A</span> <span className="hidden sm:inline">Análise</span>
              </button>
              <button
                type="button"
                onClick={() => go('/boletim')}
                aria-label="Boletim Virtual"
                aria-current={route === '/boletim' ? 'page' : undefined}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                  route === '/boletim'
                    ? 'border-neon/40 bg-neon/12 text-neon'
                    : 'border-line bg-panel/80 text-muted'
                }`}
              >
                <span className="text-xs font-bold">B</span> <span className="hidden sm:inline">Boletim</span>
              </button>
              <button
                type="button"
                onClick={() => go('/historico')}
                aria-label="Histórico"
                aria-current={route === '/historico' ? 'page' : undefined}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                  route === '/historico'
                    ? 'border-neon/40 bg-neon/12 text-neon'
                    : 'border-line bg-panel/80 text-muted'
                }`}
              >
                <span className="text-xs font-bold">H</span> <span className="hidden sm:inline">Histórico</span>
              </button>
              <button
                type="button"
                onClick={() => go('/desempenho')}
                aria-label="Desempenho"
                aria-current={route === '/desempenho' ? 'page' : undefined}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                  route === '/desempenho'
                    ? 'border-neon/40 bg-neon/12 text-neon'
                    : 'border-line bg-panel/80 text-muted'
                }`}
              >
                <span className="text-xs font-bold">D</span> <span className="hidden sm:inline">Desempenho</span>
              </button>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neon/25 bg-neon/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-neon">
              <span className="h-1.5 w-1.5 rounded-full bg-neon" /> Offline
            </span>
          </header>

          <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <ErrorBoundary key={route}>
              {controller.loading ? (
                <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm text-neon">
                  <div className="animate-spin h-6 w-6 border-2 border-neon/25 rounded-full border-neon/25 text-neon"></div> A carregar FutebolLab...
                </div>
              ) : controller.error ? (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">
                  {controller.error}
                </div>
              ) : (
                <>
                  {route === '/' && (
                    <DashboardPage data={controller.data} navigate={go} onOpenMatch={() => {}} />
                  )}
                  {route === '/analise' && (
                    <RealAnalysisPage
                      real={real}
                      onAddSelection={slip.addSelection}
                      slipCount={slip.draft.length}
                      goToSlip={() => go('/boletim')}
                    />
                  )}
                  {route === '/boletim' && <SlipPage slip={slip} goToAnalysis={() => go('/analise')} />}
                  {route === '/historico' && <HistoricalPage controller={controller} />}
                  {route === '/desempenho' && <PerformancePage />}
                  {route === '/tv' && <TVPage />}
                  {route === '/definicoes' && <SettingsPage controller={controller} />}
                </>
              )}
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  );
}

function HistoricalPage({ controller }: { controller: ReturnType<typeof useAppData> }) {
  const { data } = controller;
  const matches = data.matches.length > 0 ? data.matches : [];

  return (
    <div className="p-8 bg-panel/50 min-h-screen">
      <h2 className="text-2xl font-bold text-neon mb-6">Histórico de Jogos</h2>
      {matches.length === 0 && (
        <p className="text-muted">Nenhum jogo no histórico.</p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border-border/50">
          <thead>
            <tr className="border-b border-neon/20 text-neutral-300 text-sm">
              <th className="py-3 text-left">Jogo</th>
              <th className="py-3 text-left">Casa</th>
              <th className="py-3 text-left">Fora</th>
              <th className="py-3 text-left">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((match) => {
              const home = ((match as any) || {}).homeTeam || 'Equipa desconhecida';
              const away = ((match as any) || {}).awayTeam || 'Equipa desconhecida';
              const result =
                match.homeScore !== undefined && match.awayScore !== undefined
                  ? `${match.homeScore}-${match.awayScore}`
                  : '—';
              return (
                <tr key={match.id} className="border-b border-border/30 hover:bg-panel/20">
                  <td className="py-3 font-medium">{match.id}</td>
                  <td className="py-3">{home}</td>
                  <td className="py-3">{away}</td>
                  <td className="py-3">{result}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}