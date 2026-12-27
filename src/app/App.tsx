import { useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardPage } from '../ui/pages/DashboardPage';
import { LiveCenterPage } from '../ui/pages/LiveCenterPage';
import { RealAnalysisPage } from '../ui/pages/RealAnalysisPage';
import { SlipPage } from '../ui/pages/SlipPage';
import { SettingsPage } from '../ui/pages/SettingsPage';
import { PerformancePage } from '../ui/pages/PerformancePage';
import { IntelligencePage } from '../ui/pages/IntelligencePage';
import { TVPage } from '../ui/pages/TVPage';
import { MatchesHubPage } from '../ui/pages/MatchesHubPage';
import { MatchCenterPage } from '../ui/pages/MatchCenterPage';
import { ErrorBoundary } from './ErrorBoundary';
import { useAppData } from './useAppData';
import { useRealData } from './useRealData';
import { useSlip } from './useSlip';
import { readRouteFromHash, navigateTo, primaryRoutes, routes, type RoutePath } from './routes';
import { Activity, BarChart3, Brain, History, LayoutDashboard, Menu, Radio, Search, Settings2, Ticket, Tv, X } from 'lucide-react';

const ICONS: Record<RoutePath, any> = {
  '/': LayoutDashboard,
  '/jogos': Search,
  '/live': Radio,
  '/analise': Activity,
  '/inteligencia': Brain,
  '/tv': Tv,
  '/boletim': Ticket,
  '/historico': History,
  '/desempenho': BarChart3,
  '/definicoes': Settings2,
};

export function App() {
  const controller = useAppData();
  const [route, setRoute] = useState<RoutePath>(readRouteFromHash);
  const [menuOpen, setMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const realEnabled = route === '/' || route === '/jogos' || route === '/live' || route === '/analise' || route === '/boletim' || route === '/inteligencia';
  const real = useRealData('eng.1', realEnabled);
  const slip = useSlip(realEnabled ? real.data : null);

  const go = useCallback((path: RoutePath) => {
    navigateTo(path);
    setRoute(path);
    setMenuOpen(false);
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

  const selectedMatchId = useMemo(() => {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    const q = raw.split('?')[1] || '';
    return new URLSearchParams(q).get('match');
  }, [route]);

  return (
    <div className="min-h-screen pb-[86px] lg:pb-0 bg-[#070b10]">
      <div className="mx-auto flex max-w-[1680px]">
        <aside className="sticky top-0 hidden h-screen w-[250px] shrink-0 flex-col border-r border-white/8 bg-[#090d13]/75 px-4 py-5 backdrop-blur-xl lg:flex">
          <button type="button" onClick={() => go('/')} className="mb-7 flex items-center gap-3 text-left">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C8FF00]/35 bg-[linear-gradient(135deg,rgba(200,255,0,0.22),rgba(0,255,157,0.10))] text-[#dfff5a] shadow-[0_0_28px_rgba(200,255,0,0.14)]">
              <span className="text-sm font-black">FL</span>
            </span>
            <span>
              <span className="block text-lg font-black tracking-tight text-white">FUTEBOLLAB</span>
              <span className="text-[10px] uppercase tracking-[0.24em] text-[#7f8ea0]">Inteligência desportiva</span>
            </span>
          </button>

          <div className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#6f7f91]">Menu</div>
          <nav aria-label="Navegação principal" className="flex flex-col gap-1">
            {routes.filter(r => r.nav === 'primary' || r.path === '/boletim' || r.path === '/desempenho').map((item) => {
              const active = route === item.path;
              const Icon = ICONS[item.path];
              return (
                <button key={item.path} type="button" onClick={() => go(item.path)} aria-current={active ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all ${active ? 'bg-[linear-gradient(90deg,rgba(200,255,0,0.16),rgba(0,255,157,0.05))] text-white border border-[#C8FF00]/20' : 'text-[#8A97A6] hover:bg-white/[0.04] hover:text-white border border-transparent'}`}>
                  <Icon size={17} className={active ? 'text-[#dfff5a]' : 'text-[#7f8ea0] group-hover:text-[#d7e6a0]'} />
                  <span>{item.label}</span>
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#C8FF00] shadow-[0_0_10px_#C8FF00]" />}
                </button>
              );
            })}
            <div className="my-2 border-t border-white/8" />
            {routes.filter(r => r.nav === 'secondary' && r.path !== '/boletim' && r.path !== '/desempenho').map((item) => {
              const active = route === item.path;
              const Icon = ICONS[item.path];
              return (
                <button key={item.path} type="button" onClick={() => go(item.path)} className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${active ? 'text-white bg-white/[0.05]' : 'text-[#7f8ea0] hover:bg-white/[0.03] hover:text-white'}`}>
                  <Icon size={16} className={active ? 'text-[#dfff5a]' : ''} /><span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="mt-auto rounded-2xl border border-white/8 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between text-[11px]"><span className="text-[#8A97A6]">Dados locais</span><span className="inline-flex items-center gap-1.5 font-semibold text-[#00ff9d]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />Preservados</span></div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#7f8ea0]">ESPN em tempo real quando disponível. Sem dados inventados.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-white/8 bg-[#070b10]/82 backdrop-blur-xl">
            <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <button type="button" onClick={() => go('/')} className="flex items-center gap-2 shrink-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/10 text-[#dfff5a] text-xs font-black">FL</span>
                <span className="hidden sm:block text-base font-black tracking-tight text-white">FUTEBOLLAB</span>
              </button>
              <div className="flex-1 max-w-xl">
                <form onSubmit={(e)=>{ e.preventDefault(); if (globalSearch.trim()) { navigateTo('/jogos'); setRoute('/jogos'); window.location.hash = `/jogos?q=${encodeURIComponent(globalSearch.trim())}`; setGlobalSearch(''); } }} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] focus-within:border-[#C8FF00]/35">
                  <Search size={15} className="text-[#8A97A6] shrink-0" />
                  <input value={globalSearch} onChange={(e)=>setGlobalSearch(e.target.value)} placeholder="Pesquisar jogos ou equipas..." className="w-full bg-transparent text-sm text-white placeholder:text-[#6f7f91] outline-none" />
                </form>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-2 rounded-full border border-[#00ff9d]/20 bg-[#00ff9d]/8 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8fffd0]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />EM DIRETO</span>
                <button type="button" onClick={()=>setMenuOpen(v=>!v)} className="inline-flex lg:hidden items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-white" aria-label="Menu">
                  {menuOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
              </div>
            </div>
            {menuOpen && (
              <div className="border-t border-white/8 px-4 py-3 lg:hidden bg-[#0b1118]/95">
                <div className="grid grid-cols-2 gap-2">
                  {routes.map((item)=>{ const Icon=ICONS[item.path]; const active=route===item.path; return (
                    <button key={item.path} type="button" onClick={()=>go(item.path)} className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm ${active?'bg-[#C8FF00]/10 text-[#dfff5a] border border-[#C8FF00]/20':'text-[#9aa8b7] border border-white/8 bg-white/[0.02]'}`}>
                      <Icon size={15} />{item.label}
                    </button>
                  );})}
                </div>
              </div>
            )}
          </header>

          <main className="mx-auto max-w-[1600px] px-3 py-4 sm:px-6 sm:py-6 lg:px-8 page-enter">
            <ErrorBoundary key={route + (selectedMatchId || '')}>
              {controller.loading ? (
                <div className="flex min-h-[55vh] items-center justify-center">
                  <div className="glass-panel rounded-2xl px-8 py-6 text-center">
                    <div className="mx-auto mb-3 h-10 w-10 rounded-full border-2 border-[#C8FF00]/20 border-t-[#C8FF00] animate-spin" />
                    <div className="text-sm font-semibold text-white">A iniciar FUTEBOLLAB</div>
                    <div className="mt-1 text-xs text-[#8A97A6]">A carregar dados locais e módulos...</div>
                  </div>
                </div>
              ) : controller.error ? (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-200">{controller.error}</div>
              ) : (
                <>
                  {route === '/' && <DashboardPage />}
                  {route === '/jogos' && <MatchesHubPage />}
                  {route === '/live' && <LiveCenterPage />}
                  {route === '/analise' && (selectedMatchId ? <MatchCenterPage matchId={selectedMatchId} leagueCode={new URLSearchParams((window.location.hash.split('?')[1]||'')).get('league') || undefined} onBack={() => go('/jogos')} /> : <RealAnalysisPage real={real} onAddSelection={slip.addSelection} slipCount={slip.draft.length} goToSlip={() => go('/boletim')} />)}
                  {route === '/inteligencia' && <IntelligencePage />}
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

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#080c12]/95 backdrop-blur-xl lg:hidden safe-bottom" aria-label="Navegação móvel">
        <div className="mx-auto grid max-w-lg grid-cols-6 gap-0.5 px-1.5 py-2">
          {primaryRoutes.map((item) => {
            const Icon = ICONS[item.path];
            const active = route === item.path || (item.path === '/jogos' && route === '/jogos');
            return (
              <button key={item.path} type="button" onClick={() => go(item.path)} className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-2 text-[9px] font-semibold transition ${active ? 'text-[#dfff5a] bg-[#C8FF00]/10' : 'text-[#7f8ea0]'}`}>
                <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
                <span className="whitespace-nowrap leading-none">{item.shortLabel}</span>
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
