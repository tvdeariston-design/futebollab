import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../ui/components/Primitives';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error | null } {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('FutebolLab: erro de renderização', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertTriangle size={36} className="text-amber-300" />
        <h1 className="text-xl font-bold text-white">Ocorreu um erro inesperado</h1>
        <p className="max-w-md text-sm text-muted">{this.state.error.message}</p>
        <Button onClick={() => { this.setState({ error: null }); window.location.hash = '/'; }}>
          <RotateCcw size={15} /> Voltar ao início
        </Button>
      </div>
    );
  }
}
