import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  ClipboardList,
  Home,
  Loader2,
  Settings,
  Swords,
  Ticket,
  Trophy,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type { MatchResult } from '../core/simulation/types';
import { MatchDetail } from '../ui/components/MatchDetail';
import { CompetitionsPage } from '../ui/pages/CompetitionsPage';
import { DashboardPage } from '../ui/pages/DashboardPage';
import { MatchesPage } from '../ui/pages/MatchesPage';
import { RealAnalysisPage } from '../ui/pages/RealAnalysisPage';
import { SettingsPage } from '../ui/pages/SettingsPage';
import { SimulatorPage } from '../ui/pages/SimulatorPage';
import { SlipPage } from '../ui/pages/SlipPage';
import { TeamsPage } from '../ui/pages/TeamsPage';
import { ErrorBoundary } from './ErrorBoundary';
import { classicRoutes, navigateTo, readRouteFromHash, routes, type RoutePath } from './routes';
import { useAppData } from './useAppData';
import { useRealData } from './useRealData';
import { useSlip } from './useSlip';

const NAV_ICONS = {
  '/': Home,
  '/equipas': Users,
  '/simulador': Swords,
  '/competicoes': Trophy,
  '/resultados': ClipboardList,
  '/definicoes': Settings,
  '/analise': Activity,
  '/boletim': Ticket,
} as const satisfies Record<RoutePath, typeof Home>;

export function App() {
  const controller = useAppData();
  const [route, setRoute] = useState<RoutePath>(readRouteFromHash);
  const realEnabled = route === '/analise' || route === '/boletim';
  const real = useRealData('eng.1', realEnabled);
  const slip = useSlip(realEnabled ? real.data : null);
  const [simulateTeamId, setSimulateTeamId] = useState<string | undefined>();
  const [selectedMatch, setSelectedMatch] = useState<MatchResult | null>(null);

  useEffect(() => {
    const onHashChange = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!controller.toast) return;
    const timer = window.setTimeout(() => controller.dismissToast(), 3500);
    return () => window.clearTimeout(timer);
  }, [controller.toast, controller.dismissToast]);

  const go = (path: RoutePath) => {
    navigateTo(path);
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const simulateTeam = (teamId: string) => {
    setSimulateTeamId(teamId);
    go('/simulador');
  };

  return (
    <div className="min-h-screen pb-20 lg:pb-0">
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line/80 bg-panel/70 px-4 py-6 lg:flex">
          <button type="button" onClick={() => go('/')} className="mb-8 flex items-center gap-3 text-left">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-neon/40 bg-neon/10 text-neon glow-neon">
              <BarChart3 size={22} />
            </span>
            <span>
              <span className="block text-lg font-black tracking-tight text-white">Futebol<span className="text-neon">Lab</span></span>
              <span className="block text-[10px] uppercase tracking-widest text-muted">Simulador Pro</span>
            </span>
          </button>

          <nav aria-label="Navegação principal" className="flex flex-col gap-1.5">
            {routes.map((item) => {
              const Icon = NAV_ICONS[item.path];
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-neon/12 text-neon border border-neon/30'
                      : 'text-muted hover:bg-panel-2 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-xl border border-line bg-ink/50 p-3 text-[11px] text-muted">
            <div className="flex items-center gap-1.5 font-semibold text-neon">
              <WifiOff size={13} /> Modo offline
            </div>
            <p className="mt-1 leading-relaxed">Dados guardados apenas neste dispositivo.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line/80 bg-ink/85 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
            <button type="button" onClick={() => go('/')} className="flex items-center gap-2.5 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-neon/40 bg-neon/10 text-neon">
                <BarChart3 size={19} />
              </span>
              <span className="text-base font-black text-white">Futebol<span className="text-neon">Lab</span></span>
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
                <Activity size={14} /> <span className="hidden sm:inline">Análise</span>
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
                <Ticket size={14} /> <span className="hidden sm:inline">Boletim</span>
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
                  <Loader2 size={22} className="animate-spin" /> A carregar FutebolLab...
                </div>
              ) : controller.error ? (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">
                  {controller.error}
                </div>
              ) : (
                <>
                  {route === '/' && (
                    <DashboardPage data={controller.data} navigate={go} onOpenMatch={setSelectedMatch} />
                  )}
                  {route === '/equipas' && (
                    <TeamsPage controller={controller} onSimulateTeam={simulateTeam} />
                  )}
                  {route === '/simulador' && (
                    <SimulatorPage controller={controller} initialHomeId={simulateTeamId} />
                  )}
                  {route === '/competicoes' && <CompetitionsPage controller={controller} />}
                  {route === '/resultados' && (
                    <MatchesPage controller={controller} selectedMatch={selectedMatch} onSelectMatch={setSelectedMatch} />
                  )}
                  {route === '/definicoes' && <SettingsPage controller={controller} />}
                  {route === '/analise' && (
                    <RealAnalysisPage
                      real={real}
                      onAddSelection={slip.addSelection}
                      slipCount={slip.draft.length}
                      goToSlip={() => go('/boletim')}
                    />
                  )}
                  {route === '/boletim' && <SlipPage slip={slip} goToAnalysis={() => go('/analise')} />}
                </>
              )}
            </ErrorBoundary>
          </main>
        </div>
      </div>

      <nav aria-label="Navegação móvel" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {classicRoutes.map((item) => {
          const Icon = NAV_ICONS[item.path];
          const active = route === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => go(item.path)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[9px] font-bold transition ${
                active ? 'text-neon' : 'text-muted'
              }`}
            >
              <Icon size={19} />
              {item.shortLabel}
            </button>
          );
        })}
      </nav>

      {selectedMatch && route !== '/resultados' && (
        <MatchDetail
          match={selectedMatch}
          teams={controller.data.teams}
          onClose={() => setSelectedMatch(null)}
        />
      )}

      {controller.toast && (
        <div
          role="status"
          className={`animate-rise-in fixed bottom-24 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl lg:bottom-6 ${
            controller.toast.tone === 'error'
              ? 'border-red-500/40 bg-[#2a1114] text-red-200'
              : 'border-neon/40 bg-[#0f2419] text-neon'
          }`}
        >
          <span>{controller.toast.text}</span>
          <button type="button" onClick={controller.dismissToast} aria-label="Fechar aviso" className="text-current opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
