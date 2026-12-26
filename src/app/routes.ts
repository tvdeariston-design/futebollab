export type RoutePath =
  | '/'
  | '/live'
  | '/analise'
  | '/boletim'
  | '/historico'
  | '/desempenho'
  | '/tv'
  | '/definicoes';

export interface RouteDefinition {
  path: RoutePath;
  label: string;
  shortLabel: string;
}

export const routes: readonly RouteDefinition[] = [
  { path: '/', label: 'Início', shortLabel: 'Início' },
  { path: '/live', label: 'LIVE Center', shortLabel: 'LIVE' },
  { path: '/analise', label: 'Análise', shortLabel: 'Probabilidades' },
  { path: '/boletim', label: 'Boletim Virtual', shortLabel: 'Previsões' },
  { path: '/historico', label: 'Histórico', shortLabel: 'Histórico' },
  { path: '/desempenho', label: 'Desempenho', shortLabel: 'Estatísticas' },
  { path: '/tv', label: 'TV', shortLabel: 'TV' },
  { path: '/definicoes', label: 'Definições', shortLabel: 'Definições' },
];

export function readRouteFromHash(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const clean = raw.split('?')[0] || '/';
  return routes.find((route) => route.path === clean)?.path ?? '/';
}

export function navigateTo(path: RoutePath): void {
  window.location.hash = path;
}
