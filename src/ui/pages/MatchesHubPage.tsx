import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock3, Flame, Radio, RefreshCw, Search, Trophy } from 'lucide-react';
import { analyzeMatch } from '../../core/probability/model';
import type { MatchAnalysis } from '../../core/probability/types';
import { useRealData } from '../../app/useRealData';
import { useLiveData } from '../../app/useLiveData';
import { REAL_LEAGUES } from '../../core/realdata/espn';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { CompactMatchCard } from '../components/MatchCard';

type Tab = 'all' | 'live' | 'upcoming' | 'finished';
type Day = 'all' | 'today' | 'tomorrow';

function fmtDate(v: string) {
  const d = new Date(v); if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function sameDay(a: Date, b: Date) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }

export function MatchesHubPage() {
  const real = useRealData('eng.1', true);
  const liveData = useLiveData(true, 120000);
  const [tab, setTab] = useState<Tab>('all');
  const [league, setLeague] = useState<string>('all');
  const [day, setDay] = useState<Day>('all');
  const [q, setQ] = useState('');

  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    const params = new URLSearchParams(raw.split('?')[1] || '');
    const qp = params.get('q'); const qt = params.get('tab'); const ql = params.get('league');
    if (qp) setQ(qp);
    if (qt === 'live' || qt === 'upcoming' || qt === 'finished' || qt === 'all') setTab(qt);
    if (ql) setLeague(ql);
  }, []);

  const leagueOptions = useMemo(() => [{ code: 'all', name: 'Todas as competições' }, ...REAL_LEAGUES.map(l => ({ code: l.code, name: l.name }))], []);

  const sourceMatches = useMemo(() => {
    // merge: live feed (all leagues) + selected league feed for richer upcoming/finished
    const map = new Map<string, any>();
    for (const m of liveData.matches) map.set(`${m.leagueCode}:${m.id}`, m);
    for (const m of real.data?.matches ?? []) map.set(`${m.leagueCode}:${m.id}`, m);
    return Array.from(map.values());
  }, [liveData.matches, real.data?.matches]);

  const analyses = useMemo(() => {
    const map = new Map<string, MatchAnalysis | null>();
    const standings = real.data?.standings ?? null;
    const all = real.data?.matches ?? [];
    for (const m of all) { if (m.status === 'post') continue; map.set(m.id, analyzeMatch(m, standings, all)); }
    return map;
  }, [real.data]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const now = new Date();
    const tomorrow = new Date(now); tomorrow.setDate(now.getDate()+1);
    return sourceMatches.filter((m) => {
      if (tab === 'live' && m.status !== 'in') return false;
      if (tab === 'upcoming' && m.status !== 'pre') return false;
      if (tab === 'finished' && m.status !== 'post') return false;
      if (league !== 'all' && m.leagueCode !== league) return false;
      if (day !== 'all') {
        const d = new Date(m.date);
        if (day === 'today' && !sameDay(d, now)) return false;
        if (day === 'tomorrow' && !sameDay(d, tomorrow)) return false;
      }
      if (query && !`${m.home?.name} ${m.away?.name} ${m.leagueName} ${m.leagueCode}`.toLowerCase().includes(query)) return false;
      return true;
    }).sort((a,b) => {
      const rank = (s:string)=> s==='in'?0:s==='pre'?1:2;
      return rank(a.status)-rank(b.status) || (a.status==='post' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
    });
  }, [sourceMatches, tab, league, day, q]);

  const counts = useMemo(() => ({
    all: sourceMatches.length,
    live: sourceMatches.filter(m=>m.status==='in').length,
    upcoming: sourceMatches.filter(m=>m.status==='pre').length,
    finished: sourceMatches.filter(m=>m.status==='post').length,
  }), [sourceMatches]);

  function openMatch(m: any) { window.location.hash = `/analise?match=${encodeURIComponent(m.id)}&league=${encodeURIComponent(m.leagueCode)}`; }

  const mkt = (a: MatchAnalysis | null | undefined, id: string) => a?.markets.find(x=>x.id===id)?.probability ?? null;
  const loading = real.loading || liveData.loading;

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="cinema-panel rounded-[24px] p-4 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#C8FF00]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2"><Badge tone="neon"><Flame size={11} />Jogos</Badge><Badge tone="blue">Dados reais ESPN</Badge></div>
            <h1 className="mt-2 text-2xl sm:text-4xl font-black tracking-tight text-white">Centro de <span className="text-[#dfff5a]">Jogos</span></h1>
            <p className="mt-1.5 text-sm text-[#8A97A6] max-w-2xl">Todos os jogos disponíveis nas ligas suportadas. Sem dados inventados.</p>
          </div>
          <Button variant="secondary" onClick={() => { real.reload(); liveData.reload(); }} ariaLabel="Atualizar"><RefreshCw size={15} className={(real.refreshing||liveData.refreshing)?'animate-spin':''}/>Atualizar</Button>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {([{k:'live',l:'Em direto',i:<Radio size={13}/>,c:'text-[#00ff9d]'},{k:'upcoming',l:'Próximos',i:<Clock3 size={13}/>,c:'text-[#8beaff]'},{k:'finished',l:'Finalizados',i:<Trophy size={13}/>,c:'text-white'},{k:'all',l:'Total',i:<Calendar size={13}/>,c:'text-[#dfff5a]'}] as const).map(s => (
            <div key={s.k} className="rounded-xl border border-white/8 bg-black/20 px-3 py-3">
              <div className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider ${s.c}`}>{s.i}{s.l}</div>
              <div className="mt-1 text-2xl font-black text-white tabular-nums">{counts[s.k]}</div>
            </div>
          ))}
        </div>
      </section>

      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#708195]" />
              <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Pesquisar equipa ou competição..." className="w-full rounded-xl border border-white/10 bg-[#0b1118]/80 py-3 pl-9 pr-3 text-sm text-white outline-none focus:border-[#C8FF00]/40" />
            </label>
            <select value={league} onChange={(e)=>setLeague(e.target.value)} className="rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-3 text-sm text-white outline-none focus:border-[#C8FF00]/40 sm:max-w-[260px]">
              {leagueOptions.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {([{id:'all',l:'Todos'},{id:'live',l:'Em direto'},{id:'upcoming',l:'Próximos'},{id:'finished',l:'Finalizados'}] as const).map(t => (
                <button key={t.id} type="button" onClick={()=>setTab(t.id)} className={`shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-bold border transition min-h-[42px] ${tab===t.id ? 'bg-[#C8FF00]/12 text-[#eaff7a] border-[#C8FF00]/25' : 'border-white/8 text-[#8A97A6] hover:text-white bg-white/[0.02]'}`}>{t.l}</button>
              ))}
            </div>
            <div className="flex gap-1.5 ml-auto">
              {([{id:'all',l:'Qualquer dia'},{id:'today',l:'Hoje'},{id:'tomorrow',l:'Amanhã'}] as const).map(d => (
                <button key={d.id} type="button" onClick={()=>setDay(d.id)} className={`shrink-0 rounded-lg px-2.5 py-2 text-[11px] font-semibold border transition ${day===d.id ? 'border-[#00d4ff]/25 bg-[#00d4ff]/10 text-[#8beaff]' : 'border-white/8 text-[#708195]'}`}>{d.l}</button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {loading && sourceMatches.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({length:6}).map((_,i)=><div key={i} className="h-44 rounded-2xl border border-white/8 bg-white/[0.03] animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <Card className="p-8"><EmptyState title="Sem jogos para este filtro" description="Ajusta competição, estado, dia ou pesquisa." action={<Button size="sm" variant="secondary" onClick={()=>{setQ(''); setTab('all'); setLeague('all'); setDay('all');}}>Limpar filtros</Button>} /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => {
            const a = analyses.get(m.id);
            return (
              <CompactMatchCard key={`${m.leagueCode}:${m.id}`}
                league={m.leagueName} country={m.leagueCountry}
                homeName={m.home.shortName || m.home.name} awayName={m.away.shortName || m.away.name}
                homeLogo={m.home.logo} awayLogo={m.away.logo}
                homeScore={m.homeScore} awayScore={m.awayScore}
                status={m.status} statusDetail={m.statusDetail} clock={m.clock} dateLabel={fmtDate(m.date)}
                probHome={mkt(a,'1X2_H')} probDraw={mkt(a,'1X2_D')} probAway={mkt(a,'1X2_A')}
                onOpen={() => openMatch(m)}
                watchMatch={{ id: m.id, home: m.home.name, away: m.away.name, league: m.leagueName, country: m.leagueCountry, kickoff: m.date }}
                footer={m.status==='in' && m.clock ? <div className="mt-2 text-[10px] text-[#7dffca] inline-flex items-center gap-1"><Radio size={10}/>Em direto · {m.clock}</div> : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
