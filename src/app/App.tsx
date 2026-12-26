import { useCallback, useEffect, useState } from 'react';
import { DashboardPage } from '../ui/pages/DashboardPage';
import { LiveCenterPage } from '../ui/pages/LiveCenterPage';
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
import { Activity, BarChart3, History, LayoutDashboard, Radio, Settings2, Ticket, Tv } from 'lucide-react';

const ICONS: Record<RoutePath, any> = {
  '/': LayoutDashboard,
  '/live': Radio,
  '/analise': Activity,
  '/boletim': Ticket,
  '/historico': History,
  '/desempenho': BarChart3,
  '/tv': Tv,
  '/definicoes': Settings2,
};

export function App() {
  const controller = useAppData();
  const [route, setRoute] = useState<RoutePath>(readRouteFromHash);

  const realEnabled = route === '/analise' || route === '/boletim' || route === '/';
  const real = useRealData('eng.1', realEnabled);
  const slip = useSlip(realEnabled ? real.data : null);

  const go = useCallback((path: RoutePath) => {
    navigateTo(path);
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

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

  const routeLabel = routes.find((item) => item.path === route)?.label ?? 'FutebolLab';

  return (
    <div className="min-h-screen pb-24 lg:pb-0">
      <div className="mx-auto flex max-w-[1680px]">
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-white/8 bg-[#090d13]/70 px-4 py-6 backdrop-blur-xl lg:flex">
          <button type="button" onClick={() => go('/')} className="mb-8 flex items-center gap-3 text-left">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-[#00ff9d]/30 bg-[linear-gradient(135deg,rgba(0,255,157,0.18),rgba(0,212,255,0.12))] text-[#00ff9d] shadow-[0_0_30px_rgba(0,255,157,0.12)]">
              <span className="text-sm font-black">FL</span>
            </span>
            <span>
              <span className="block text-lg font-black tracking-tight text-white">FUTEBOLLAB</span>
              <span className="text-[10px] uppercase tracking-[0.24em] text-[#7f8ea0]">Football Intelligence</span>
            </span>
          </button>

          <div className="mb-4 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#6f7f91]">Command Center</div>
          <nav aria-label="Navegação principal" className="flex flex-col gap-1.5">
            {routes.map((item) => {
              const active = route === item.path;
              const Icon = ICONS[item.path];
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all ${
                    active
                      ? 'bg-[linear-gradient(90deg,rgba(0,255,157,0.14),rgba(0,212,255,0.06))] text-white border border-[#00ff9d]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                      : 'text-[#8A97A6] hover:bg-white/[0.04] hover:text-white border border-transparent'
                  }`}
                >
                  <Icon size={17} className={active ? 'text-[#00ff9d]' : 'text-[#7f8ea0] group-hover:text-[#9fdcc6]'} />
                  <span>{item.label}</span>
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#00ff9d] shadow-[0_0_10px_#00ff9d]" />}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto space-y-3">
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#8A97A6]">Estado do sistema</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#00ff9d]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />LIVE READY</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#7f8ea0]">Dados locais preservados. ESPN em tempo real quando disponível.</p>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-white/8 bg-[#07090d]/72 backdrop-blur-xl">
            <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => go('/')} className="flex items-center gap-2.5 lg:hidden">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d] text-xs font-black">FL</span>
                  <span className="text-base font-black text-white">FUTEBOLLAB</span>
                </button>
                <div className="hidden lg:block">
                  <div className="text-[10px] uppercase tracking-[0.24em] text-[#6f7f91]">FUTEBOLLAB 5.0 · Cinematic Intelligence</div>
                  <div className="text-sm font-semibold text-white">{routeLabel}</div>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-2 flex-1 max-w-xl mx-4">
                <div className="flex w-full items-center gap-2 rounded-xl border border-white/8 bg-black/20 px-3 py-2 text-sm text-[#7f8ea0] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                  <span className="text-[#00ff9d]">⌕</span>
                  <span className="truncate">Command search · use Análise/Histórico para filtrar dados reais</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#00ff9d]/20 bg-[#00ff9d]/8 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8fffd0]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" /> LIVE
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-semibold text-[#9aa8b7]">
                  Dados: {real.data?.source ?? (controller.loading ? 'a carregar' : 'local')}
                </span>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 page-enter">
            <ErrorBoundary key={route}>
              {controller.loading ? (
                <div className="flex min-h-[55vh] items-center justify-center">
                  <div className="glass-panel rounded-2xl px-8 py-6 text-center">
                    <div className="mx-auto mb-3 h-10 w-10 rounded-full border-2 border-[#00ff9d]/20 border-t-[#00ff9d] animate-spin" />
                    <div className="text-sm font-semibold text-white">A iniciar FUTEBOLLAB</div>
                    <div className="mt-1 text-xs text-[#8A97A6]">A carregar dados locais e módulos de análise...</div>
                  </div>
                </div>
              ) : controller.error ? (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">{controller.error}</div>
              ) : (
                <>
                  {route === '/' && <DashboardPage data={controller.data} navigate={go} onOpenMatch={() => {}} />}
                  {route === '/live' && <LiveCenterPage />}
                  {route === '/analise' && <RealAnalysisPage real={real} onAddSelection={slip.addSelection} slipCount={slip.draft.length} goToSlip={() => go('/boletim')} />}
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

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#080c12]/92 backdrop-blur-xl lg:hidden" aria-label="Navegação móvel">
        <div className="mx-auto flex max-w-2xl gap-1 overflow-x-auto px-2 py-2 no-scrollbar">
          {routes.map((item) => {
            const Icon = ICONS[item.path];
            const active = route === item.path;
            return (
              <button key={item.path} type="button" onClick={() => go(item.path)} className={`flex min-w-[64px] flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold transition ${active ? 'text-[#00ff9d] bg-[#00ff9d]/8' : 'text-[#7f8ea0]'}`}>
                <Icon size={18} />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function HistoricalPage({ controller }: { controller: ReturnType<typeof useAppData> }) {
  const { data } = controller;
  const [q, setQ] = useState('');
  const [state, setState] = useState<'all'|'played'|'pending'>('all');
  const matches = (data.matches ?? []).slice().sort((a: any,b: any) => String(b.kickoff || b.id).localeCompare(String(a.kickoff || a.id)));
  const filtered = matches.filter((m: any) => {
    const home = m.homeTeam || m.homeName || '';
    const away = m.awayTeam || m.awayName || '';
    const played = m.homeScore !== undefined && m.awayScore !== undefined;
    const stateOk = state==='all' || (state==='played' && played) || (state==='pending' && !played);
    const qOk = !q.trim() || `${home} ${away} ${m.id}`.toLowerCase().includes(q.toLowerCase());
    return stateOk && qOk;
  });
  const played = matches.filter((m: any) => m.homeScore !== undefined && m.awayScore !== undefined).length;
  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-6 sm:p-7">
        <div className="pointer-events-none absolute right-0 top-0 h-52 w-52 rounded-full bg-[#00ff9d]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00d4ff]">Match Archive</div>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Histórico de <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">Jogos</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Registo local de jogos e resultados guardados neste dispositivo.</p>
          </div>
          <div className="flex gap-2">
            <span className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs text-[#9aa8b7]">Total: <strong className="text-white">{matches.length}</strong></span>
            <span className="rounded-xl border border-[#00ff9d]/20 bg-[#00ff9d]/8 px-3 py-2 text-xs text-[#8fffd0]">Concluídos: <strong>{played}</strong></span>
          </div>
        </div>
      </section>
      <div className="glass-card rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Pesquisar equipa ou jogo..." className="flex-1 rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-2.5 text-sm text-white outline-none focus:border-[#00d4ff]/50" />
        <div className="flex gap-2">
          {(['all','played','pending'] as const).map(s => (
            <button key={s} type="button" onClick={()=>setState(s)} className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${state===s?'border-[#00ff9d]/25 bg-[#00ff9d]/10 text-[#7dffca]':'border-white/10 text-[#8A97A6] hover:text-white'}`}>{s==='all'?'Todos':s==='played'?'Concluídos':'Pendentes'}</button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-[#8A97A6]">Nenhum jogo encontrado para este filtro.</div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-white/8 text-[#8A97A6] text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4 text-left">Jogo</th>
                  <th className="py-3 px-4 text-left">Casa</th>
                  <th className="py-3 px-4 text-left">Fora</th>
                  <th className="py-3 px-4 text-left">Resultado</th>
                  <th className="py-3 px-4 text-left">Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((match: any) => {
                  const home = match.homeTeam || match.homeName || 'Equipa desconhecida';
                  const away = match.awayTeam || match.awayName || 'Equipa desconhecida';
                  const playedMatch = match.homeScore !== undefined && match.awayScore !== undefined;
                  const result = playedMatch ? `${match.homeScore}-${match.awayScore}` : '—';
                  return (
                    <tr key={match.id} className="border-b border-white/5 hover:bg-white/[0.03] transition">
                      <td className="py-3 px-4 font-medium text-slate-200 text-sm">{match.id}</td>
                      <td className="py-3 px-4 text-[#c8d3df] text-sm">{home}</td>
                      <td className="py-3 px-4 text-[#c8d3df] text-sm">{away}</td>
                      <td className="py-3 px-4 font-black text-[#00ff9d]">{result}</td>
                      <td className="py-3 px-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold border ${playedMatch ? 'border-[#00ff9d]/25 bg-[#00ff9d]/10 text-[#7dffca]' : 'border-white/10 bg-white/5 text-[#9aa8b7]'}`}>{playedMatch ? 'Concluído' : 'Pendente'}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
