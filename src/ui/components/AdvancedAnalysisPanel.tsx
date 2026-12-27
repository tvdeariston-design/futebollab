import { useMemo } from 'react';
import { AlertTriangle, BarChart3, Shield, Target, TrendingUp } from 'lucide-react';
import type { MatchAnalysis } from '../../core/probability/types';
import type { RealMatch, RealStandings } from '../../core/realdata/types';
import { analyzeMatch } from '../../core/probability/model';
import { avg, buildTeamAnalysis, fmtAvg, fmtPct, getStandingsRow, h2h, pct, type SplitStats, type TeamAnalysis } from '../../core/analysis/teamStats';
import { Badge, Card } from './Primitives';

function pctOrDash(n: number, d: number) { return fmtPct(pct(n,d)); }
function avgOrDash(n: number, d: number) { return fmtAvg(avg(n,d)); }

function StatRow({ label, home, away, suffix = '' }: { label: string; home: string | number; away: string | number; suffix?: string }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-white/6 bg-white/[0.02] px-3 py-2 text-[11px]">
      <div className="text-right font-semibold text-white tabular-nums">{home}{suffix}</div>
      <div className="text-center text-[#708195] px-2 min-w-[120px]">{label}</div>
      <div className="text-left font-semibold text-white tabular-nums">{away}{suffix}</div>
    </div>
  );
}

function SplitCard({ title, s, accent }: { title: string; s: SplitStats; accent: string }) {
  const gf = avgOrDash(s.goalsFor, s.sample);
  const ga = avgOrDash(s.goalsAgainst, s.sample);
  return (
    <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold text-white">{title}</div>
        <span className="text-[10px] font-semibold" style={{ color: accent }}>{s.sample} jogos</span>
      </div>
      {s.sample === 0 ? <div className="mt-3 text-xs text-[#708195]">Sem amostra disponível.</div> : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/[0.03] p-2"><div className="text-sm font-black text-[#00ff9d]">{s.wins}</div><div className="text-[9px] text-[#8A97A6]">V</div></div>
            <div className="rounded-xl bg-white/[0.03] p-2"><div className="text-sm font-black text-[#d5dde6]">{s.draws}</div><div className="text-[9px] text-[#8A97A6]">E</div></div>
            <div className="rounded-xl bg-white/[0.03] p-2"><div className="text-sm font-black text-[#ff8a8a]">{s.losses}</div><div className="text-[9px] text-[#8A97A6]">D</div></div>
          </div>
          <div className="mt-3 space-y-1.5 text-[11px]">
            <Line label="Golos marcados / jogo" value={gf} />
            <Line label="Golos sofridos / jogo" value={ga} />
            <Line label="Sem sofrer golos" value={pctOrDash(s.cleanSheets, s.sample)} />
            <Line label="Sem marcar" value={pctOrDash(s.failedToScore, s.sample)} />
            <Line label="Ambas marcam" value={pctOrDash(s.btts, s.sample)} />
            <Line label="Mais de 2.5 golos" value={pctOrDash(s.over25, s.sample)} />
            <Line label="Menos de 2.5 golos" value={pctOrDash(s.under25, s.sample)} />
          </div>
        </>
      )}
    </div>
  );
}
function Line({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-2"><span className="text-[#8A97A6]">{label}</span><span className="font-semibold text-white">{value}</span></div>;
}

function BarCompare({ label, left, right, leftLabel, rightLabel }: { label: string; left: number | null; right: number | null; leftLabel?: string; rightLabel?: string }) {
  const l = left ?? 0; const r = right ?? 0; const total = l + r || 1;
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] mb-1"><span className="text-[#7dffca] font-semibold">{leftLabel ?? fmtPct(left)}</span><span className="text-[#708195]">{label}</span><span className="text-[#8beaff] font-semibold">{rightLabel ?? fmtPct(right)}</span></div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/8">
        <div className="bg-[#00ff9d] stat-bar-fill" style={{ width: `${(l/total)*100}%` }} />
        <div className="bg-[#00d4ff] stat-bar-fill" style={{ width: `${(r/total)*100}%` }} />
      </div>
    </div>
  );
}

function FormDots({ matches }: { matches: TeamAnalysis['recentMatches'] }) {
  if (matches.length === 0) return <span className="text-[11px] text-[#708195]">Sem dados</span>;
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {matches.slice(0, 10).map((m, i) => (
        <span key={i} title={`${m.result} ${m.gf}-${m.ga} vs ${m.opponent} (${m.venue==='home'?'casa':'fora'})`} className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-black ${m.result==='V'?'bg-[#00ff9d]/15 text-[#7dffca] border border-[#00ff9d]/20':m.result==='E'?'bg-white/8 text-[#c8d3df] border border-white/10':'bg-red-500/12 text-red-300 border border-red-500/20'}`}>{m.result}</span>
      ))}
    </div>
  );
}

export function AdvancedAnalysisPanel({ match, standings, allMatches, analysis: provided }: { match: RealMatch; standings: RealStandings | null; allMatches: readonly RealMatch[]; analysis?: MatchAnalysis | null }) {
  const analysis = useMemo(() => provided ?? (match.status !== 'post' ? analyzeMatch(match, standings, allMatches) : null), [provided, match, standings, allMatches]);
  const home = useMemo(() => buildTeamAnalysis(match.home.id, match.home.name, allMatches), [match, allMatches]);
  const away = useMemo(() => buildTeamAnalysis(match.away.id, match.away.name, allMatches), [match, allMatches]);
  const rowHome = getStandingsRow(standings, match.home.id);
  const rowAway = getStandingsRow(standings, match.away.id);
  const h2hData = useMemo(() => h2h(allMatches, match.home.id, match.away.id, 10), [allMatches, match.home.id, match.away.id]);

  const markets = analysis?.markets ?? [];
  const m = (id: string) => markets.find(x=>x.id===id)?.probability ?? null;
  const marketRows = [
    { label: 'Vitória casa (1)', id: '1X2_H' },
    { label: 'Empate (X)', id: '1X2_D' },
    { label: 'Vitória fora (2)', id: '1X2_A' },
    { label: 'Dupla hipótese 1X', id: 'DC_1X' },
    { label: 'Dupla hipótese X2', id: 'DC_X2' },
    { label: 'Ambas marcam - Sim', id: 'BTTS_YES' },
    { label: 'Mais de 1.5 golos', id: 'OU_1.5_OVER' },
    { label: 'Mais de 2.5 golos', id: 'OU_2.5_OVER' },
    { label: 'Mais de 3.5 golos', id: 'OU_3.5_OVER' },
    { label: 'Menos de 2.5 golos', id: 'OU_2.5_UNDER' },
  ].map(r => ({ ...r, p: m(r.id) }));

  const confidence = home.overall.sample + away.overall.sample;
  const confidenceLabel = confidence >= 30 ? 'Alta' : confidence >= 16 ? 'Média' : 'Baixa';
  const confidenceTone = confidence >= 30 ? 'neon' : confidence >= 16 ? 'blue' : 'amber';

  // automatic report (data-driven, no certainties)
  const report: string[] = [];
  const homeHomeGF = avg(home.home.goalsFor, home.home.sample);
  const awayAwayGA = avg(away.away.goalsAgainst, away.away.sample);
  if (homeHomeGF != null && awayAwayGA != null) {
    if (homeHomeGF >= 1.6 && awayAwayGA >= 1.3) report.push(`A equipa da casa marca em média ${homeHomeGF.toFixed(2)} golos em casa, enquanto o visitante sofre ${awayAwayGA.toFixed(2)} fora — contexto favorável a golos para a casa (sem garantia).`);
    else report.push(`A equipa da casa marca ${homeHomeGF.toFixed(2)} golos/jogo em casa e o visitante sofre ${awayAwayGA.toFixed(2)} fora; vantagem ofensiva da casa não é extrema.`);
  }
  const awayAwayGF = avg(away.away.goalsFor, away.away.sample);
  const homeHomeGA = avg(home.home.goalsAgainst, home.home.sample);
  if (awayAwayGF != null && homeHomeGA != null) report.push(`Fora, o visitante marca ${awayAwayGF.toFixed(2)} e sofre ${awayAwayGA?.toFixed(2) ?? '—'} por jogo; a casa sofre ${homeHomeGA.toFixed(2)} em casa.`);
  const over25 = m('OU_2.5_OVER');
  const btts = m('BTTS_YES');
  if (over25 != null) report.push(`Modelo estima ${(over25*100).toFixed(1)}% para Mais de 2.5 golos (${(100-over25*100).toFixed(1)}% para Menos de 2.5), com base em médias de golos e força ofensiva/defensiva.`);
  if (btts != null) report.push(`Probabilidade estimada de Ambas Marcam: ${(btts*100).toFixed(1)}%. Frequência observada: casa ${fmtPct(pct(home.overall.btts, home.overall.sample))} | fora ${fmtPct(pct(away.overall.btts, away.overall.sample))}.`);
  if (home.last5.sample >= 3 && home.overall.sample >= 8) {
    const recentGF = avg(home.last5.goalsFor, home.last5.sample);
    const seasonGF = avg(home.overall.goalsFor, home.overall.sample);
    if (recentGF != null && seasonGF != null) {
      const diff = recentGF - seasonGF;
      if (Math.abs(diff) >= 0.35) report.push(`Forma recente da casa ${diff>0?'acima':'abaixo'} da média da época (${recentGF.toFixed(2)} vs ${seasonGF.toFixed(2)} golos marcados/jogo nos últimos 5).`);
    }
  }
  if (h2hData.summary.sample > 0) report.push(`Confrontos diretos disponíveis: ${h2hData.summary.sample}. Resultado agregado (perspetiva da casa): ${h2hData.summary.homeWins}V ${h2hData.summary.draws}E ${h2hData.summary.awayWins}D.`);
  report.push('Limitação: análise calculada apenas com dados reais disponíveis na fonte atual (ESPN/classificação/jogos). Sem dados inventados.');

  const unavailable = ['xG/xGA', 'Remates e remates à baliza', 'Posse de bola detalhada por jogo', 'Cantos/faltas/cartões por jogo', 'Golos por intervalo de minutos', 'Lesões/suspensões/11 provável', 'Odds reais de mercado (apenas odd justa do modelo)'];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={confidenceTone}>Confiança dos dados: {confidenceLabel}</Badge>
        <Badge tone="blue">Amostra: casa {home.overall.sample} jogos · fora {away.overall.sample} jogos</Badge>
        {analysis && <Badge tone="neutral">Modelo: Poisson/Dixon-Coles</Badge>}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3"><Shield size={15} className="text-[#00ff9d]"/><div className="text-sm font-bold text-white">{match.home.name} — Casa</div></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SplitCard title="Em casa" s={home.home} accent="#00ff9d" />
            <SplitCard title="Geral (época/janela)" s={home.overall} accent="#7dffca" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <SplitCard title="Últimos 5" s={home.last5} accent="#dfff5a" />
            <SplitCard title="Últimos 10" s={home.last10} accent="#dfff5a" />
            <SplitCard title="Últimos 15" s={home.last15} accent="#dfff5a" />
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3"><Shield size={15} className="text-[#00d4ff]"/><div className="text-sm font-bold text-white">{match.away.name} — Fora</div></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SplitCard title="Fora" s={away.away} accent="#00d4ff" />
            <SplitCard title="Geral (época/janela)" s={away.overall} accent="#8beaff" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <SplitCard title="Últimos 5" s={away.last5} accent="#dfff5a" />
            <SplitCard title="Últimos 10" s={away.last10} accent="#dfff5a" />
            <SplitCard title="Últimos 15" s={away.last15} accent="#dfff5a" />
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3"><Target size={15} className="text-[#C8FF00]"/><div className="text-sm font-bold text-white">Comparação direta (casa vs fora)</div></div>
        <div className="space-y-2">
          <StatRow label="Jogos (amostra)" home={home.home.sample} away={away.away.sample} />
          <StatRow label="Vitórias" home={`${home.home.wins} (${pctOrDash(home.home.wins, home.home.sample)})`} away={`${away.away.wins} (${pctOrDash(away.away.wins, away.away.sample)})`} />
          <StatRow label="Empates" home={`${home.home.draws} (${pctOrDash(home.home.draws, home.home.sample)})`} away={`${away.away.draws} (${pctOrDash(away.away.draws, away.away.sample)})`} />
          <StatRow label="Derrotas" home={`${home.home.losses} (${pctOrDash(home.home.losses, home.home.sample)})`} away={`${away.away.losses} (${pctOrDash(away.away.losses, away.away.sample)})`} />
          <StatRow label="Golos marcados / jogo" home={avgOrDash(home.home.goalsFor, home.home.sample)} away={avgOrDash(away.away.goalsFor, away.away.sample)} />
          <StatRow label="Golos sofridos / jogo" home={avgOrDash(home.home.goalsAgainst, home.home.sample)} away={avgOrDash(away.away.goalsAgainst, away.away.sample)} />
          <StatRow label="Sem sofrer golos" home={pctOrDash(home.home.cleanSheets, home.home.sample)} away={pctOrDash(away.away.cleanSheets, away.away.sample)} />
          <StatRow label="Sem marcar" home={pctOrDash(home.home.failedToScore, home.home.sample)} away={pctOrDash(away.away.failedToScore, away.away.sample)} />
          <StatRow label="Ambas marcam" home={pctOrDash(home.home.btts, home.home.sample)} away={pctOrDash(away.away.btts, away.away.sample)} />
          <StatRow label="Over 1.5" home={pctOrDash(home.home.over15, home.home.sample)} away={pctOrDash(away.away.over15, away.away.sample)} />
          <StatRow label="Over 2.5" home={pctOrDash(home.home.over25, home.home.sample)} away={pctOrDash(away.away.over25, away.away.sample)} />
          <StatRow label="Over 3.5" home={pctOrDash(home.home.over35, home.home.sample)} away={pctOrDash(away.away.over35, away.away.sample)} />
          <StatRow label="Under 2.5" home={pctOrDash(home.home.under25, home.home.sample)} away={pctOrDash(away.away.under25, away.away.sample)} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <BarCompare label="Média golos marcados" left={avg(home.home.goalsFor,home.home.sample)} right={avg(away.away.goalsFor,away.away.sample)} leftLabel={avgOrDash(home.home.goalsFor,home.home.sample)} rightLabel={avgOrDash(away.away.goalsFor,away.away.sample)} />
          <BarCompare label="Média golos sofridos" left={avg(home.home.goalsAgainst,home.home.sample)} right={avg(away.away.goalsAgainst,away.away.sample)} leftLabel={avgOrDash(home.home.goalsAgainst,home.home.sample)} rightLabel={avgOrDash(away.away.goalsAgainst,away.away.sample)} />
        </div>
        {(rowHome || rowAway) && (
          <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-3 text-[11px] text-[#9aa8b7]">
            <div className="font-semibold text-white mb-1">Contexto de classificação (real)</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>Casa: {rowHome ? `${rowHome.rank}º · ${rowHome.points} pts · ${rowHome.wins}V ${rowHome.draws}E ${rowHome.losses}D` : 'indisponível'}</span>
              <span>Fora: {rowAway ? `${rowAway.rank}º · ${rowAway.points} pts · ${rowAway.wins}V ${rowAway.draws}E ${rowAway.losses}D` : 'indisponível'}</span>
            </div>
          </div>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3"><TrendingUp size={15} className="text-[#00ff9d]"/><div className="text-sm font-bold text-white">Forma recente</div></div>
          <div className="space-y-3">
            <div><div className="text-[10px] uppercase tracking-wider text-[#708195] mb-1.5">{match.home.name} (mais recente →)</div><FormDots matches={home.recentMatches} /></div>
            <div><div className="text-[10px] uppercase tracking-wider text-[#708195] mb-1.5">{match.away.name} (mais recente →)</div><FormDots matches={away.recentMatches} /></div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold text-white mb-2">Últimos jogos — casa</div>
              <div className="space-y-1.5">
                {home.recentMatches.slice(0,5).map((m,i)=>(<div key={i} className="flex items-center justify-between gap-2 text-[11px] rounded-lg bg-white/[0.02] px-2.5 py-2"><span className={`font-black ${m.result==='V'?'text-[#7dffca]':m.result==='E'?'text-[#d5dde6]':'text-red-300'}`}>{m.result}</span><span className="min-w-0 flex-1 truncate text-[#c8d3df]">{m.venue==='home'?'vs':'@'} {m.opponent}</span><span className="font-bold text-white">{m.gf}-{m.ga}</span></div>))}
                {home.recentMatches.length===0 && <div className="text-[11px] text-[#708195]">Sem jogos recentes disponíveis.</div>}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-white mb-2">Últimos jogos — fora</div>
              <div className="space-y-1.5">
                {away.recentMatches.slice(0,5).map((m,i)=>(<div key={i} className="flex items-center justify-between gap-2 text-[11px] rounded-lg bg-white/[0.02] px-2.5 py-2"><span className={`font-black ${m.result==='V'?'text-[#7dffca]':m.result==='E'?'text-[#d5dde6]':'text-red-300'}`}>{m.result}</span><span className="min-w-0 flex-1 truncate text-[#c8d3df]">{m.venue==='home'?'vs':'@'} {m.opponent}</span><span className="font-bold text-white">{m.gf}-{m.ga}</span></div>))}
                {away.recentMatches.length===0 && <div className="text-[11px] text-[#708195]">Sem jogos recentes disponíveis.</div>}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3"><BarChart3 size={15} className="text-[#00d4ff]"/><div className="text-sm font-bold text-white">Confrontos diretos (H2H)</div></div>
          {h2hData.summary.sample === 0 ? <p className="text-sm text-[#8A97A6]">Sem confrontos diretos encontrados na janela de dados disponível.</p> : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center mb-3">
                <div className="rounded-xl border border-[#00ff9d]/15 bg-[#00ff9d]/[0.05] p-3"><div className="text-lg font-black text-[#7dffca]">{h2hData.summary.homeWins}</div><div className="text-[10px] text-[#8A97A6]">Vitórias casa</div></div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3"><div className="text-lg font-black text-white">{h2hData.summary.draws}</div><div className="text-[10px] text-[#8A97A6]">Empates</div></div>
                <div className="rounded-xl border border-[#00d4ff]/15 bg-[#00d4ff]/[0.05] p-3"><div className="text-lg font-black text-[#8beaff]">{h2hData.summary.awayWins}</div><div className="text-[10px] text-[#8A97A6]">Vitórias fora</div></div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] mb-3">
                <div className="rounded-lg bg-black/20 p-2.5"><span className="text-[#8A97A6]">Média golos (casa): </span><strong className="text-white">{fmtAvg(avg(h2hData.summary.goalsHome, h2hData.summary.sample))}</strong></div>
                <div className="rounded-lg bg-black/20 p-2.5"><span className="text-[#8A97A6]">Média golos (fora): </span><strong className="text-white">{fmtAvg(avg(h2hData.summary.goalsAway, h2hData.summary.sample))}</strong></div>
                <div className="rounded-lg bg-black/20 p-2.5"><span className="text-[#8A97A6]">Ambas marcam: </span><strong className="text-white">{pctOrDash(h2hData.summary.btts, h2hData.summary.sample)}</strong></div>
                <div className="rounded-lg bg-black/20 p-2.5"><span className="text-[#8A97A6]">Over 2.5: </span><strong className="text-white">{pctOrDash(h2hData.summary.over25, h2hData.summary.sample)}</strong></div>
              </div>
              <div className="space-y-1.5">
                {h2hData.games.slice(0,6).map((g)=> (
                  <div key={g.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/6 bg-white/[0.02] px-3 py-2 text-[11px]">
                    <span className="text-[#708195]">{new Date(g.date).toLocaleDateString('pt-PT')}</span>
                    <span className="min-w-0 flex-1 truncate text-center text-white">{g.home.shortName} <strong className="text-[#C8FF00]">{g.homeScore}-{g.awayScore}</strong> {g.away.shortName}</span>
                    <span className="text-[#708195]">{g.leagueName}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2"><Target size={15} className="text-[#C8FF00]"/><div className="text-sm font-bold text-white">Mercados e probabilidades (modelo)</div></div>
          <Badge tone="amber">Estimativas — não são odds reais</Badge>
        </div>
        {marketRows.some(r=>r.p!=null) ? (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full min-w-[520px] text-xs">
              <thead className="text-[10px] uppercase tracking-wider text-[#708195]"><tr><th className="px-2 py-2 text-left">Mercado</th><th className="px-2 py-2 text-center">Prob. modelo</th><th className="px-2 py-2 text-center">Odd justa</th><th className="px-2 py-2 text-center">Frequência casa</th><th className="px-2 py-2 text-center">Frequência fora</th></tr></thead>
              <tbody>
                {marketRows.filter(r=>r.p!=null).map(r => {
                  const observedHome = r.id==='BTTS_YES'?pctOrDash(home.home.btts,home.home.sample): r.id==='OU_1.5_OVER'?pctOrDash(home.home.over15,home.home.sample): r.id==='OU_2.5_OVER'?pctOrDash(home.home.over25,home.home.sample): r.id==='OU_3.5_OVER'?pctOrDash(home.home.over35,home.home.sample): r.id==='OU_2.5_UNDER'?pctOrDash(home.home.under25,home.home.sample): '—';
                  const observedAway = r.id==='BTTS_YES'?pctOrDash(away.away.btts,away.away.sample): r.id==='OU_1.5_OVER'?pctOrDash(away.away.over15,away.away.sample): r.id==='OU_2.5_OVER'?pctOrDash(away.away.over25,away.away.sample): r.id==='OU_3.5_OVER'?pctOrDash(away.away.over35,away.away.sample): r.id==='OU_2.5_UNDER'?pctOrDash(away.away.under25,away.away.sample): '—';
                  return (
                    <tr key={r.id} className="border-t border-white/6">
                      <td className="px-2 py-2 font-medium text-white">{r.label}</td>
                      <td className="px-2 py-2 text-center font-bold text-[#dfff5a]">{(r.p!*100).toFixed(1)}%</td>
                      <td className="px-2 py-2 text-center text-[#9aa8b7]">{(1/r.p!).toFixed(2)}</td>
                      <td className="px-2 py-2 text-center text-[#9aa8b7]">{observedHome}</td>
                      <td className="px-2 py-2 text-center text-[#9aa8b7]">{observedAway}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-[#8A97A6]">Probabilidades indisponíveis (dados insuficientes ou jogo finalizado).</p>}
        <p className="mt-3 text-[10px] text-[#708195]">“Odd justa” = 1/probabilidade do modelo. Não é odd real de mercado. Frequências observadas usam a amostra disponível (casa/fora).</p>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3"><AlertTriangle size={15} className="text-amber-300"/><div className="text-sm font-bold text-white">Relatório automático (português de Portugal)</div></div>
        <div className="space-y-2 text-sm text-[#c8d3df] leading-relaxed">
          {report.map((line, i) => <p key={i}>• {line}</p>)}
        </div>
        <div className="mt-4 rounded-xl border border-white/8 bg-black/20 p-3">
          <div className="text-[11px] font-semibold text-white mb-2">Dados não disponíveis na fonte atual (não inventados)</div>
          <div className="flex flex-wrap gap-2">{unavailable.map(u => <span key={u} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-[#8A97A6]">{u}</span>)}</div>
        </div>
      </Card>
    </div>
  );
}
