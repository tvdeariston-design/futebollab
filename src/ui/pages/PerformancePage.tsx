import { Badge, Button, Card } from '../components/Primitives';
import { binaryBrierScore, logLossSimples } from '../../core/slip/model';
import { useRealData } from '../../app/useRealData';
import { useSlip } from '../../app/useSlip';

export function PerformancePage() {
  const { data } = useRealData('eng.1');
  const { predictions } = useSlip(data);

  const resolved = predictions.filter((p) => p.resolved);
  const hitCount = resolved.filter((p) => p.hit).length;
  const total = resolved.length;
  const brierScore = binaryBrierScore(resolved);
  const logLoss = logLossSimples(resolved);
  const accuracy = total > 0 ? (hitCount / total) * 100 : 0;

  const kpiStats = {
    'Total de Previsões': total,
    'Acertos': hitCount,
    'Taxa de Acerto': accuracy.toFixed(1) + '%',
    'Brier Score': brierScore !== null ? brierScore.toFixed(4) : 'N/A',
    'Log Loss': logLoss !== null ? logLoss.toFixed(4) : 'N/A',
  };

  const calibrationBins: Array<{range: string; count: number; observedRate: string}> = [];
  if (resolved.length > 0) {
    const binSize = 0.1;
    for (let i = 0; i < 10; i++) {
      const min = i * binSize;
      const max = min + binSize;
      const binPredictions = resolved.filter((p) => p.probability > min && p.probability <= max);
      if (binPredictions.length > 0) {
        const observedRate = binPredictions.filter((p) => p.hit).length / binPredictions.length;
        calibrationBins.push({
          range: `${(min * 100).toFixed(0)}%-${(max * 100).toFixed(0)}%`,
          count: binPredictions.length,
          observedRate: observedRate.toFixed(2),
        });
      }
    }
  }

  return (
    <div className="min-h-screen bg-[color_panel] text-white">
      <nav className="border-b border-border/50 backdrop-blur-sm bg-panel/80 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Badge tone="neon">DESEMPENHO ESTATÍSTICO</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm">
              <span>Novo Boletim</span>
            </Button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-6 pb-12">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {['Total de Previsões', 'Acertos', 'Taxa de Acerto', 'Brier Score', 'Log Loss'].map((label, i) => (
            <Card key={i} className="p-4 border-border/50">
              <div className="text-sm text-muted mb-2">{label}</div>
              <div className="font-medium">{kpiStats[label as keyof typeof kpiStats]}</div>
            </Card>
          ))}

          <Card className="p-4 border-border/50">
            <h3 className="text-sm font-medium text-muted mb-4">Calibração</h3>
            {calibrationBins.length === 0 ? (
              <p className="text-muted">Sem dados suficientes para calibração</p>
            ) : (
              <div className="space-y-1 text-xs">
                {calibrationBins.map((bin, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{bin.range}</span>
                    <span>{bin.observedRate}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 border-border/50">
            <h3 className="text-sm font-medium text-muted mb-4">Evolução Temporal</h3>
            <p className="text-muted">Gráfico de evolução das métricas ao longo do tempo</p>
          </Card>
        </div>
      </main>
    </div>
  );
}
