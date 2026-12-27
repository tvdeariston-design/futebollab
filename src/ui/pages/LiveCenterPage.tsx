import { useMemo, useState } from 'react';
import { AlertTriangle, Clock3, Radio, RefreshCw, Search, Trophy } from 'lucide-react';
import { useLiveData } from '../../app/useLiveData';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { CompactMatchCard } from '../components/MatchCard';

function fmtDate(v: string | null | undefined) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function LiveCenterPage() {
  const live = useLiveData(true, 120000);
  const [q, setQ] = useState('');
  const [league, setLeague] = useState('Todas');
  const [view, setView] = useState<'live' | 'upcoming' | 'finished' | 'all'>('live');

  const leagues = useMemo(() => ['Todas', ...Array.from(new Set(live.matches.map((m) => m.leagueName))).sort((a, b) => a.localeCompare(b, 'pt'))], [live.matches]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return live.matches.filter((m) => {
      if (view === 'live' && m.status !== 'in') return false;
      if (view === 'upcoming' && m.status !== 'pre') return false;
      if (view === 'finished' && m.status !== 'post') return false;
      if (league !== 'Todas' && m.leagueName !== league) return false;
      if (!query) return true;
      return `${m.home.name} ${m.away.name} ${m.home.shortName} ${m.away.shortName} ${m.leagueName} ${m.leagueCountry}`.toLowerCase().includes(query);
    }).sort((a, b) => {
      const rank = (s: string) => (s === 'in' ? 0 : s === 'pre' ? 1 : 2);
      return rank(a.status) - rank(b.status) || (a.status === 'post' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || a.leagueName.localeCompare(b.leagueName);
    });
  }, [live.matches, view, league, q]);

  const totalLive = live.liveMatches.length;
  const upcoming = live.matches.filter((m) => m.status === 'pre').length;
  const finished = live.matches.filter((m) => m.status === 'post').length;

  function openMatch(m: any) {
    window.location.hash = `/analise?match=${encodeURIComponent(m.id)}&league=${encodeURIComponent(m.leagueCode)}`;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="cinema-panel rounded-[24px] p-4 sm:p-6 overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#00ff9d]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />CENTRO EM DIRETO</Badge>
              <Badge tone="blue">Ligas ESPN suportadas</Badge>
            </div>
            <h1 className="mt-2 text-2xl sm:text-4xl font-black tracking-tight text-white">Resultados <span className="text-[#dfff5a]">em direto</span></h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#8A97A6]">Acompanha jogos em direto, próximos e finalizados nas ligas suportadas. Estados reais da fonte ESPN.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#7f8ea0]">
              <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${live.loading ? 'bg-amber-400 animate-pulse' : 'bg-[#00ff9d] animate-pulse-live'}`} />{live.loading ? 'A sincronizar...' : live.refreshing ? 'A atualizar...' : 'Sincronizado'}</span>
              <span>Última atualização: {fmtDate(live.lastUpdated)}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="rounded-2xl border border-[#00ff9d]/20 bg-[#00ff9d]/8 px-4 py-3 text-center min-w-[96px]">
              <div className="text-[9px] uppercase tracking-[0.18em] text-[#8fdcc2]">EM DIRETO</div>
              <div className="mt-1 text-3xl font-black text-[#00ff9d] tabular-nums">{totalLive}</div>
            </div>
            <Button variant="secondary" onClick={live.reload} ariaLabel="Atualizar" disabled={live.refreshing}><RefreshCw size={15} className={live.refreshing ? 'animate-spin' : ''} /></Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#00ff9d]"><Radio size={12}/>Ao vivo</div><div className="mt-1 text-xl font-black text-white">{totalLive}</div></div>
          <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#8beaff]"><Clock3 size={12}/>Próximos</div><div className="mt-1 text-xl font-black text-white">{upcoming}</div></div>
          <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#FFC85A]"><Trophy size={12}/>Finalizados</div><div className="mt-1 text-xl font-black text-white">{finished}</div></div>
        </div>
      </section>

      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#708195]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar equipa ou liga..." className="w-full rounded-xl border border-white/10 bg-[#0b1118]/80 py-3 pl-9 pr-3 text-sm text-white outline-none focus:border-[#C8FF00]/40" />
            </label>
            <select value={league} onChange={(e) => setLeague(e.target.value)} className="rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-3 text-sm text-white outline-none focus:border-[#C8FF00]/40 sm:max-w-[260px]">
              {leagues.map((l) => <option key={l} value={l}>{l === 'Todas' ? 'Todas as ligas' : l}</option>)}
            </select>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {([{id:'live',l:`Em direto (${totalLive})`},{id:'upcoming',l:`Próximos (${upcoming})`},{id:'finished',l:`Finalizados (${finished})`},{id:'all',l:'Todos'}] as const).map((t) => (
              <button key={t.id} type="button" onClick={() => setView(t.id)} className={`shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-bold border transition min-h-[42px] ${view === t.id ? 'bg-[#C8FF00]/12 text-[#eaff7a] border-[#C8FF00]/25' : 'border-white/8 text-[#8A97A6] hover:text-white bg-white/[0.02]'}`}>{t.l}</button>
            ))}
          </div>
        </div>
      </Card>

      {live.errors.length > 0 && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-400/8 p-4 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={14} />Algumas ligas não responderam (dados parciais)</div>
          <div className="mt-2 flex flex-wrap gap-2">{live.errors.map((e) => <span key={e.league} className="rounded-full border border-amber-400/20 bg-black/20 px-2.5 py-1">{e.league}</span>)}</div>
        </div>
      )}

      {live.loading && live.matches.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 rounded-2xl border border-white/8 bg-white/[0.03] animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <Card className="p-8"><EmptyState title={view === 'live' ? 'Sem jogos em direto neste momento' : 'Sem jogos para este filtro'} description={view === 'live' ? 'Quando houver jogos em direto nas ligas ESPN suportadas, aparecem aqui automaticamente.' : 'Ajusta liga, estado ou pesquisa.'} action={<Button size="sm" variant="secondary" onClick={live.reload}>Atualizar</Button>} /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => (
            <CompactMatchCard key={`${m.leagueCode}:${m.id}`}
              league={m.leagueName} country={m.leagueCountry}
              homeName={m.home.shortName || m.home.name} awayName={m.away.shortName || m.away.name}
              homeLogo={m.home.logo} awayLogo={m.away.logo}
              homeScore={m.homeScore} awayScore={m.awayScore}
              status={m.status} statusDetail={m.statusDetail} clock={m.clock} dateLabel={fmtDate(m.date)}
              onOpen={() => openMatch(m)}
              watchMatch={{ id: m.id, home: m.home.name, away: m.away.name, league: m.leagueName, country: m.leagueCountry, kickoff: m.date }}
              footer={m.status === 'in' ? <div className="mt-2 text-[10px] text-[#7dffca] inline-flex items-center gap-1"><Radio size={10} />{m.clock || 'EM DIRETO'}{m.statusDetail ? ` · ${m.statusDetail}` : ''}</div> : undefined}
            />
          ))}
        </div>
      )}

      <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4 text-[11px] leading-relaxed text-[#7f8ea0]">
        <strong className="text-slate-200">Cobertura:</strong> ligas Ligas ESPN suportadas no FutebolLab ({live.leagues.map(l => l.shortName).join(', ')}). Não é cobertura mundial completa; estados vêm da fonte.
      </div>
    </div>
  );
}
