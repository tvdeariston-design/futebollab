import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock3,
  Database,
  Info,
  Plus,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Trophy,
} from 'lucide-react';
import { analyzeMatch } from '../../core/probability/model';
import type { MatchAnalysis } from '../../core/probability/types';
import { deriveTeamForm } from '../../core/realdata/espn';
import type { RealMatch } from '../../core/realdata/types';
import type { SlipSelection } from '../../core/slip/model';
import type { useRealData } from '../../app/useRealData';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { WatchLiveButton } from '../components/WatchLiveButton';

type StatusFilter = 'pre' | 'in' | 'post';

const FILTERS: readonly { id: StatusFilter; label: string }[] = [
  { id: 'pre', label: 'Próximos' },
  { id: 'in', label: 'Ao vivo' },
  { id: 'post', label: 'Resultados' },
];

const MARKET_GROUPS = ['Resultado (1X2)', 'Dupla hipótese', 'Mais/Menos 1.5', 'Mais/Menos 2.5', 'Mais/Menos 3.5', 'Ambas marcam', 'Resultado exato'] as const;

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function statusLabel(match: RealMatch): string {
  if (match.status === 'in') return match.clock || 'AO VIVO';
  if (match.status === 'post') return 'FINAL';
  return formatDate(match.date);
}

function TeamBadge({ logo, name }: { logo?: string; name: string }) {
  return logo ? (
    <img src={logo} alt={name} loading="lazy" className="h-7 w-7 shrink-0 object-contain" />
  ) : (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-panel-2 text-[10px] font-bold text-[#8A97A6]">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function RealAnalysisPage({
  real,
  onAddSelection,
  slipCount,
  goToSlip,
}: {
  real: ReturnType<typeof useRealData>;
  onAddSelection: (selection: SlipSelection) => void;
  slipCount: number;
  goToSlip: () => void;
}) {
  const [filter, setFilter] = useState<StatusFilter>('pre');
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);
  const [expandedMarkets, setExpandedMarkets] = useState<string | null>(null);
  const [showStandings, setShowStandings] = useState(false);

  const { data } = real;
  const analyses = useMemo(() => {
    const result = new Map<string, MatchAnalysis | null>();
    if (!data) return result;
    for (const match of data.matches) {
      if (match.status === 'post') continue;
      result.set(match.id, analyzeMatch(match, data.standings, data.matches));
    }
    return result;
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const list = data.matches.filter((match) => match.status === filter);
    return list.sort((a, b) => (filter === 'post' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [data, filter]);

  const counts = useMemo(() => ({
    pre: data?.matches.filter((match) => match.status === 'pre').length ?? 0,
    in: data?.matches.filter((match) => match.status === 'in').length ?? 0,
    post: data?.matches.filter((match) => match.status === 'post').length ?? 0,
  }), [data]);

  const addMarket = (match: RealMatch, marketId: string, probability: number, odd: number, marketLabel: string) => {
    onAddSelection({
      id: `${match.id}:${marketId}`,
      matchId: match.id,
      leagueCode: match.leagueCode,
      matchLabel: `${match.home.shortName} vs ${match.away.shortName}`,
      kickoff: match.date,
      marketId,
      marketLabel,
      probability,
      odd,
      addedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-6 sm:p-7">
        <div className="scanline" />
        <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#00d4ff]">
              <Activity size={18} />
              <span className="text-[11px] font-bold uppercase tracking-[0.24em]">Match Intelligence Hub</span>
            </div>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-5xl">Análise de <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">Jogos Reais</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">
              Dados reais da ESPN e modelo estatístico Poisson/Dixon-Coles. Probabilidades são estimativas, não garantias.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={real.reload} disabled={real.refreshing} ariaLabel="Atualizar dados reais">
              <RefreshCw size={14} className={real.refreshing ? 'animate-spin' : ''} /> Atualizar
            </Button>
            <Button size="sm" onClick={goToSlip}>
              <Ticket size={14} /> Boletim ({slipCount})
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 md:col-span-2">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex flex-1 min-w-[220px] flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#8A97A6]">
            Competição real
            <select
              aria-label="Competição real"
              value={real.leagueCode}
              onChange={(event) => real.setLeagueCode(event.target.value as typeof real.leagueCode)}
              className="rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-2.5 text-sm text-white outline-none focus:border-[#00ff9d]/60"
            >
              {real.leagues.map((league) => (
                <option key={league.code} value={league.code}>
                  {league.name} ({league.country})
                </option>
              ))}
            </select>
          </label>
          {data && (
            <div className="flex flex-col gap-1 text-[11px] text-[#8A97A6]">
              <span>Origem dos dados</span>
              <Badge tone={data.source === 'live' ? 'neon' : data.source === 'snapshot' ? 'blue' : 'amber'}>
                <Database size={11} />
                {data.source === 'live' ? 'ESPN em direto' : data.source === 'snapshot' ? 'Snapshot real' : 'Cache local'}
              </Badge>
            </div>
          )}
          <div className="flex flex-col gap-1 text-[11px] text-[#8A97A6]">
            <span>Atualizado</span>
            <span className="text-xs font-semibold text-slate-200">{data ? formatDate(data.fetchedAt) : '—'}</span>
          </div>
        </div>
        {data?.warning && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs text-amber-200">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{data.warning}</span>
          </div>
        )}
        {real.error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-200">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{real.error}</span>
          </div>
        )}
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8A97A6]">Resumo</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-xl font-black text-[#00ff9d]">{counts.pre}</div><div className="text-[10px] text-[#8A97A6]">Próximos</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-xl font-black text-[#00d4ff]">{counts.in}</div><div className="text-[10px] text-[#8A97A6]">Ao vivo</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-xl font-black text-white">{counts.post}</div><div className="text-[10px] text-[#8A97A6]">Finais</div></div>
          </div>
          <p className="mt-3 text-[11px] text-[#708195]">Selecione um jogo para ver probabilidades, mercados e explicação do modelo.</p>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              filter === item.id
                ? 'border-[#00ff9d]/35 bg-[#00ff9d]/12 text-[#7dffca]'
                : 'border-white/10 bg-white/[0.03] text-[#8A97A6] hover:text-white'
            }`}
          >
            {item.label} <span className="ml-1 opacity-70">{counts[item.id]}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowStandings((value) => !value)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-bold text-[#8A97A6] transition hover:text-[#00ff9d]"
        >
          <Trophy size={14} /> Classificação {showStandings ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {showStandings && data?.standings && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-sm font-bold text-white">Classificação real · {data.standings.season}</h2>
            <span className="text-[11px] text-[#8A97A6]">Forma derivada dos jogos reais</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="text-[10px] uppercase tracking-wider text-[#8A97A6]">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Equipa</th>
                  <th className="px-2 py-2 text-center">J</th>
                  <th className="px-2 py-2 text-center">V</th>
                  <th className="px-2 py-2 text-center">E</th>
                  <th className="px-2 py-2 text-center">D</th>
                  <th className="px-2 py-2 text-center">GM</th>
                  <th className="px-2 py-2 text-center">GS</th>
                  <th className="px-2 py-2 text-center">Pts</th>
                  <th className="px-3 py-2 text-center">Forma</th>
                </tr>
              </thead>
              <tbody>
                {data.standings.rows.map((row) => (
                  <tr key={row.teamId} className="border-t border-white/10/60">
                    <td className="px-3 py-2 font-bold text-[#00ff9d]">{row.rank}</td>
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-2 font-semibold text-slate-100">
                        <TeamBadge logo={row.crest} name={row.teamName} /> {row.teamName}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-center">{row.played}</td>
                    <td className="px-2 py-2 text-center">{row.wins}</td>
                    <td className="px-2 py-2 text-center">{row.draws}</td>
                    <td className="px-2 py-2 text-center">{row.losses}</td>
                    <td className="px-2 py-2 text-center">{row.goalsFor}</td>
                    <td className="px-2 py-2 text-center">{row.goalsAgainst}</td>
                    <td className="px-2 py-2 text-center font-bold text-white">{row.points}</td>
                    <td className="px-3 py-2 text-center font-mono text-[10px] text-[#8A97A6]">
                      {deriveTeamForm(data.matches, row.teamId) ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {real.loading ? (
        <Card className="p-8 text-center text-sm text-[#00ff9d]">A carregar jogos reais...</Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Sem jogos neste filtro"
          description="Não existem jogos reais disponíveis para esta competição e estado. Tenta outra liga ou atualizar os dados."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((match) => {
            const analysis = analyses.get(match.id) ?? null;
            const open = expandedMatch === match.id;
            const top = analysis?.markets.filter((item) => MARKET_GROUPS[0] === item.group) ?? [];
            return (
              <Card key={match.id} className="overflow-hidden">
                <div className="p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8A97A6]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={12} /> {statusLabel(match)}
                      {match.venue && <span className="hidden sm:inline">· {match.venue}</span>}
                    </span>
                    {analysis && (
                      <Badge tone={analysis.quality.level === 'alta' ? 'neon' : analysis.quality.level === 'média' ? 'blue' : 'amber'}>
                        <ShieldCheck size={11} /> Qualidade {analysis.quality.level}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <TeamBadge logo={match.home.logo} name={match.home.name} />
                      <span className="truncate text-sm font-bold text-white sm:text-base">{match.home.name}</span>
                    </div>
                    <div className="min-w-[64px] text-center">
                      {match.status === 'pre' ? (
                        <span className="text-xs font-bold text-[#00ff9d]">VS</span>
                      ) : (
                        <span className="text-lg font-black text-white">
                          {match.homeScore} - {match.awayScore}
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center justify-end gap-2">
                      <span className="truncate text-sm font-bold text-white sm:text-base">{match.away.name}</span>
                      <TeamBadge logo={match.away.logo} name={match.away.name} />
                    </div>
                  </div>
                  {analysis && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {top.map((item) => (
                        <span key={item.id} className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px]">
                          <span className="text-[#8A97A6]">{item.label}: </span>
                          <span className="font-bold text-white">{(item.probability * 100).toFixed(1)}%</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedMatch(open ? null : match.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00ff9d] hover:underline"
                    >
                      {open ? 'Ocultar mercados' : analysis ? 'Ver probabilidades e mercados' : 'Ver detalhes'}
                      {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <div className="flex items-center gap-2">
                      {match.status === 'in' && <Badge tone="red">AO VIVO {match.clock}</Badge>}
                      <WatchLiveButton match={{ id: match.id, home: match.home.name, away: match.away.name, league: match.leagueName, kickoff: match.date }} />
                    </div>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-white/10/80 bg-black/20 p-3.5 sm:p-4">
                    {!analysis ? (
                      <p className="flex items-start gap-2 text-xs text-amber-200">
                        <Info size={14} className="mt-0.5 shrink-0" />
                        Sem dados estatísticos suficientes para estimar probabilidades deste jogo. Não são inventados valores.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">Explicação do modelo</span>
                            <span className="text-[11px] text-[#8A97A6]">
                              λ casa {analysis.explanation.lambdaHome.toFixed(2)} · λ visitante {analysis.explanation.lambdaAway.toFixed(2)}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-[#8A97A6]">
                            {analysis.explanation.factors.map((factor) => (
                              <li key={factor}>• {factor}</li>
                            ))}
                          </ul>
                          {analysis.explanation.warnings.length > 0 && (
                            <div className="mt-2 rounded-lg border border-amber-400/25 bg-amber-400/10 p-2 text-[11px] text-amber-200">
                              {analysis.explanation.warnings.join(' ')}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          {MARKET_GROUPS.map((group) => {
                            const groupMarkets = analysis.markets.filter((item) => item.group === group);
                            if (groupMarkets.length === 0) return null;
                            const groupOpen = expandedMarkets === `${match.id}:${group}`;
                            const visible = groupOpen ? groupMarkets : groupMarkets.slice(0, group === 'Resultado exato' ? 4 : 3);
                            return (
                              <div key={group} className="rounded-xl border border-white/10/80 bg-white/[0.03] p-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-white">{group}</span>
                                  {groupMarkets.length > visible.length && (
                                    <button
                                      type="button"
                                      onClick={() => setExpandedMarkets(groupOpen ? null : `${match.id}:${group}`)}
                                      className="text-[11px] font-bold text-[#00ff9d] hover:underline"
                                    >
                                      {groupOpen ? 'Menos' : `Ver todos (${groupMarkets.length})`}
                                    </button>
                                  )}
                                </div>
                                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                                  {visible.map((market) => (
                                    <div
                                      key={market.id}
                                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10/60 bg-black/25 px-2.5 py-1.5 text-[11px]"
                                    >
                                      <span className="flex min-w-0 flex-col">
                                        <span className="truncate font-semibold text-slate-100">{market.label}</span>
                                        <span className="text-[10px] text-[#8A97A6]">Odd teórica {market.odd.toFixed(2)}</span>
                                      </span>
                                      <span className="flex shrink-0 items-center gap-2">
                                        <span className="font-bold text-[#00ff9d]">{(market.probability * 100).toFixed(1)}%</span>
                                        <button
                                          type="button"
                                          onClick={() => addMarket(match, market.id, market.probability, market.odd, market.label)}
                                          aria-label={`Adicionar ${market.label} ao boletim`}
                                          className="rounded-lg border border-[#00ff9d]/30 bg-[#00ff9d]/10 p-1.5 text-[#00ff9d] transition hover:bg-[#00ff9d]/20"
                                        >
                                          <Plus size={13} />
                                        </button>
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <p className="text-[10px] text-[#8A97A6]">
                          Fonte: ESPN (não oficial). Odds teóricas = 1 / probabilidade estimada; não representam ofertas de mercado nem apostas.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] leading-relaxed text-[#8A97A6]">
        <strong className="text-slate-200">Aviso:</strong> FUTEBOLLAB 5.0 é uma ferramenta de análise estatística e boletim virtual.
        Não envolve apostas reais, depósitos, pagamentos nem promessa de acertos. Modelos estimam probabilidades com base em dados
        históricos reais e podem falhar.
      </div>
    </div>
  );
}
