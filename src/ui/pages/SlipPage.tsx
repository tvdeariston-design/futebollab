import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Info,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { calibrationBins } from '../../core/probability/model';
import { binaryBrierScore } from '../../core/slip/model';
import type { useSlip } from '../../app/useSlip';
import { Badge, Button, Card, EmptyState, inputClass } from '../components/Primitives';

const STATUS_LABEL = {
  pendente: { label: 'Pendente', tone: 'neutral' as const },
  acertado: { label: 'Acertado', tone: 'neon' as const },
  falhado: { label: 'Falhado', tone: 'red' as const },
  parcial: { label: 'Parcial', tone: 'amber' as const },
};

export function SlipPage({
  slip,
  goToAnalysis,
}: {
  slip: ReturnType<typeof useSlip>;
  goToAnalysis: () => void;
}) {
  const [name, setName] = useState('');
  const resolved = slip.predictions.filter((item) => item.resolved);
  const hits = resolved.filter((item) => item.hit).length;
  const brier = binaryBrierScore(resolved);
  const bins = calibrationBins(resolved.map((item) => ({ probability: item.probability, hit: Boolean(item.hit) })));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-neon">
            <ClipboardList size={18} />
            <span className="text-[11px] font-bold uppercase tracking-widest">FutebolLab 2.0</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">Boletim Virtual</h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Testa combinações de probabilidades sobre jogos reais. Sem apostas, sem dinheiro e sem ganhos.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={goToAnalysis}>
          <BarChart3 size={14} /> Escolher jogos
        </Button>
      </div>

      <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-200">
        <span className="inline-flex items-center gap-1.5 font-bold">
          <AlertTriangle size={14} /> Aviso de correlação e limite do modelo
        </span>
        <p className="mt-1">
          A probabilidade conjunta ajustada usa Monte Carlo com o mesmo resultado simulado para todos os mercados do mesmo jogo.
          Mercados do mesmo evento são correlacionados: multiplicar probabilidades ingénuas sobreestima ou subestima o risco.
          As estimativas não são previsões garantidas.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Boletim em edição ({slip.draft.length})</h2>
          {slip.draft.length > 0 && (
            <Button variant="ghost" size="sm" onClick={slip.clearDraft}>
              <Trash2 size={13} /> Limpar
            </Button>
          )}
        </div>
        {slip.draft.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="Boletim vazio"
              description="Abre a Análise Real, escolhe um jogo e adiciona mercados com o botão +."
              action={<Button size="sm" onClick={goToAnalysis}>Ir para Análise Real</Button>}
            />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="space-y-2">
              {slip.draft.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-ink/50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">{item.matchLabel}</div>
                    <div className="text-[11px] text-muted">
                      {item.marketLabel} · {(item.probability * 100).toFixed(1)}% · odd teórica {item.odd.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => slip.removeSelection(item.id)}
                    aria-label={`Remover ${item.marketLabel}`}
                    className="rounded-lg p-1.5 text-muted transition hover:bg-red-500/15 hover:text-red-300"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-panel-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">Produto ingénuo</div>
                <div className="mt-1 text-lg font-black text-slate-200">{(slip.joint.naive * 100).toFixed(2)}%</div>
              </div>
              <div className="rounded-xl border border-neon/30 bg-neon/10 p-3">
                <div className="text-[10px] uppercase tracking-wider text-neon">Conjunta ajustada</div>
                <div className="mt-1 text-lg font-black text-neon">{(slip.joint.adjusted * 100).toFixed(2)}%</div>
                <div className="text-[10px] text-muted">{slip.joint.draws.toLocaleString('pt-PT')} simulações</div>
              </div>
              <div className="rounded-xl border border-line bg-panel-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">Odd teórica conjunta</div>
                <div className="mt-1 text-lg font-black text-white">{slip.joint.combinedOdd.toFixed(2)}</div>
              </div>
            </div>
            {slip.joint.hasCorrelatedMarkets && (
              <p className="flex items-start gap-1.5 text-[11px] text-amber-200">
                <Info size={13} className="mt-0.5 shrink-0" />
                Existem vários mercados do mesmo jogo: a probabilidade conjunta foi ajustada por correlação.
              </p>
            )}

            <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-xs font-semibold text-muted">
                Nome do boletim
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Análise Premier League"
                  className={inputClass}
                />
              </label>
              <Button onClick={() => void slip.saveCurrentSlip(name).then(() => setName(''))}>
                Guardar boletim virtual
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="text-sm font-bold text-white">Histórico de boletins ({slip.slips.length})</h2>
        {slip.slips.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Ainda não guardaste nenhum boletim virtual.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {slip.slips.map((item) => {
              const status = STATUS_LABEL[item.status];
              return (
                <div key={item.id} className="rounded-xl border border-line bg-ink/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{item.name}</span>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => void slip.removeSavedSlip(item.id)}
                      aria-label={`Eliminar ${item.name}`}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="mt-1.5 text-[11px] text-muted">
                    {new Date(item.createdAt).toLocaleString('pt-PT')} · {item.selections.length} mercados ·
                    conjunta {(item.jointAdjusted * 100).toFixed(2)}% · odd {item.combinedOdd.toFixed(2)}
                    {item.resolved > 0 && ` · ${item.hits}/${item.resolved} acertos`}
                  </div>
                  <div className="mt-2 space-y-1">
                    {item.selections.map((selection) => (
                      <div key={selection.id} className="text-[11px] text-slate-300">
                        {selection.matchLabel} · {selection.marketLabel} ({(selection.probability * 100).toFixed(1)}%)
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Trophy size={15} className="text-neon" /> Avaliação com resultados reais
        </h2>
        <p className="mt-1 text-xs text-muted">
          Comparação automática das previsões guardadas com resultados reais da ESPN. A validação cresce com o histórico.
        </p>
        {resolved.length === 0 ? (
          <p className="mt-3 text-xs text-muted">Ainda não existem previsões avaliadas com resultados reais.</p>
        ) : (
          <div className="mt-3 space-y-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-panel-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">Previsões avaliadas</div>
                <div className="mt-1 text-lg font-black text-white">{resolved.length}</div>
              </div>
              <div className="rounded-xl border border-neon/30 bg-neon/10 p-3">
                <div className="text-[10px] uppercase tracking-wider text-neon">Acertos</div>
                <div className="mt-1 text-lg font-black text-neon">
                  {hits} ({((hits / resolved.length) * 100).toFixed(1)}%)
                </div>
              </div>
              <div className="rounded-xl border border-line bg-panel-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">Brier Score (binário)</div>
                <div className="mt-1 text-lg font-black text-white">{brier?.toFixed(3) ?? '—'}</div>
                <div className="text-[10px] text-muted">Quanto menor, melhor</div>
              </div>
            </div>
            <div className="rounded-xl border border-line bg-ink/40 p-3">
              <div className="text-xs font-bold text-white">Calibração por intervalo de probabilidade</div>
              <div className="mt-2 space-y-1.5">
                {bins.filter((bin) => bin.count > 0).map((bin) => (
                  <div key={bin.range} className="grid grid-cols-[70px_1fr_110px] items-center gap-2 text-[11px]">
                    <span className="text-muted">{bin.range}</span>
                    <div className="h-2 overflow-hidden rounded-full bg-panel-2">
                      <div
                        className="h-full rounded-full bg-neon/70"
                        style={{ width: `${Math.max(2, bin.observedRate * 100)}%` }}
                      />
                    </div>
                    <span className="text-right text-slate-200">
                      prev {(bin.averageProbability * 100).toFixed(0)}% · obs {(bin.observedRate * 100).toFixed(0)}% (n={bin.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              {resolved.slice(0, 12).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    {item.hit ? <CheckCircle2 size={13} className="shrink-0 text-neon" /> : <X size={13} className="shrink-0 text-red-400" />}
                    {item.matchLabel} · {item.marketLabel} ({(item.probability * 100).toFixed(1)}%)
                  </span>
                  <span className="shrink-0 font-mono text-muted">{item.actualScore}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
