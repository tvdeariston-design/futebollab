export type RoutePath =
  | '/'
  | '/equipas'
  | '/simulador'
  | '/competicoes'
  | '/resultados'
  | '/definicoes'
  | '/analise'
  | '/boletim';

export interface RouteDefinition {
  path: RoutePath;
  label: string;
  shortLabel: string;
}

export const routes: readonly RouteDefinition[] = [
  { path: '/', label: 'Início', shortLabel: 'Início' },
  { path: '/equipas', label: 'Equipas', shortLabel: 'Equipas' },
  { path: '/simulador', label: 'Simulador', shortLabel: 'Simular' },
  { path: '/competicoes', label: 'Competições', shortLabel: 'Ligas' },
  { path: '/resultados', label: 'Resultados', shortLabel: 'Jogos' },
  { path: '/definicoes', label: 'Definições', shortLabel: 'Defin.' },
  { path: '/analise', label: 'Análise Real', shortLabel: 'Análise' },
  { path: '/boletim', label: 'Boletim Virtual', shortLabel: 'Boletim' },
] as const;

export const classicRoutes = routes.slice(0, 6);
export const realDataRoutes = routes.slice(6);

export function readRouteFromHash(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const clean = raw.split('?')[0] || '/';
  return routes.find((route) => route.path === clean)?.path ?? '/';
}

export function navigateTo(path: RoutePath): void {
  window.location.hash = path;
}
