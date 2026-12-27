import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { resetDatabase } from '../core/storage/db';
import { clearRealCache } from '../core/realdata/cache';
import { clearSlipsData } from '../core/storage/realStorage';
import scoreboardFixture from '../core/realdata/fixtures/eng1-scoreboard.json';
import standingsFixture from '../core/realdata/fixtures/eng1-standings.json';

describe('FutebolLab — testes funcionais da interface', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await Promise.all([resetDatabase(), clearRealCache(), clearSlipsData()]);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('carrega o dashboard e navega entre páginas', async () => {
    render(<App />);
    expect(await screen.findByText('Futebol.')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Análise' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Análise de Jogos Reais' })).toBeInTheDocument();

    fireEvent.click((await screen.findAllByRole('button', { name: 'Boletim Virtual' }))[0]!);
    expect(await screen.findByRole('heading', { name: 'Boletim Virtual' })).toBeInTheDocument();

    fireEvent.click((await screen.findAllByRole('button', { name: 'Histórico' }))[0]!);
    expect(await screen.findByRole('heading', { name: /Histórico de/i })).toBeInTheDocument();

    fireEvent.click((await screen.findAllByRole('button', { name: 'Desempenho' }))[0]!);
    expect(await screen.findByRole('heading', { name: /DESEMPENHO/i })).toBeInTheDocument();

    fireEvent.click((await screen.findAllByRole('button', { name: 'Definições' }))[0]!);
    expect(screen.getByRole('heading', { name: /Definições/i })).toBeInTheDocument();
  });

  it('carrega análise real, adiciona mercados e guarda boletim virtual', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input);
      return {
        ok: true,
        status: 200,
        json: async () => (url.includes('standings') ? standingsFixture : scoreboardFixture),
      };
    }));
    window.location.hash = '#/analise';
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Análise de Jogos Reais' })).toBeInTheDocument();
    expect(await screen.findByText(/ESPN em direto/)).toBeInTheDocument();

    fireEvent.click((await screen.findAllByRole('button', { name: /Ver probabilidades e mercados/ }))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar Vitória da casa ao boletim' }));

    expect(await screen.findByText('Boletim (1)')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Boletim Virtual' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Boletim Virtual' })).toBeInTheDocument();
    expect(screen.getByText('Boletim em edição (1)')).toBeInTheDocument();
    expect(screen.getByText(/Conjunta ajustada/)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Ex.: Análise Premier League'), { target: { value: 'Boletim de Teste' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar boletim virtual/ }));
    expect(await screen.findByText('Boletim de Teste')).toBeInTheDocument();
    expect(screen.getByText(/Avaliação com resultados reais/)).toBeInTheDocument();
  });
});