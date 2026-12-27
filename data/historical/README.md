# Historical snapshots (FutebolLab)

Estrutura para snapshots históricos reais (ESPN), versionados para backtests multi-temporada.

## Regras
- Apenas dados reais recolhidos das fontes já usadas pelo projeto (ESPN scoreboard/standings).
- Sem dados sintéticos/inventados.
- Recolha manual (`node scripts/fetch-historical-snapshots.mjs --season=2024 --all`), fora de build/CI.
- Validar integridade antes de usar em backtests.
- Verificar termos/permissões da fonte antes de recolha/redistribuição.

## Estrutura
- `manifest.json`: índice de épocas/ligas/ficheiros/checksums.
- `<season>/<leagueCode>.json`: snapshot por liga/época.

## Estado
Infraestrutura criada na Fase 5. Snapshots completos multi-temporada ainda não recolhidos neste commit (ver relatório).
