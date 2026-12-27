export type RoutePath =
  | '/'
  | '/jogos'
  | '/live'
  | '/analise'
  | '/inteligencia'
  | '/tv'
  | '/boletim'
  | '/historico'
  | '/desempenho'
  | '/definicoes';

export interface RouteDefinition {
  path: RoutePath;
  label: string;
  shortLabel: string;
  nav?: 'primary' | 'secondary';
}

export const routes: readonly RouteDefinition[] = [
  { path: '/', label: 'Início', shortLabel: 'Início', nav: 'primary' },
  { path: '/jogos', label: 'Jogos', shortLabel: 'Jogos', nav: 'primary' },
  { path: '/live', label: 'Em direto', shortLabel: 'Em direto', nav: 'primary' },
  { path: '/analise', label: 'Análise', shortLabel: 'Análise', nav: 'primary' },
  { path: '/tv', label: 'TV', shortLabel: 'TV', nav: 'primary' },
  { path: '/boletim', label: 'Boletim Virtual', shortLabel: 'Boletim', nav: 'secondary' },
  { path: '/historico', label: 'Histórico', shortLabel: 'Histórico', nav: 'secondary' },
  { path: '/inteligencia', label: 'Inteligência', shortLabel: 'Inteligência', nav: 'primary' },
  { path: '/desempenho', label: 'Desempenho', shortLabel: 'Desempenho', nav: 'secondary' },
  { path: '/definicoes', label: 'Definições', shortLabel: 'Definições', nav: 'secondary' },
];

export const primaryRoutes = routes.filter(r => r.nav === 'primary');
export const secondaryRoutes = routes.filter(r => r.nav === 'secondary');

export function readRouteFromHash(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const clean = raw.split('?')[0] || '/';
  return routes.find((route) => route.path === clean)?.path ?? '/';
}

export function navigateTo(path: RoutePath): void {
  window.location.hash = path;
}
