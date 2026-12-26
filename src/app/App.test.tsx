import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { resetDatabase } from '../core/storage/db';

describe('FutebolLab — testes funcionais da interface', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await resetDatabase();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('carrega o dashboard e navega entre páginas', async () => {
    render(<App />);
    expect(await screen.findByText('O teu laboratório')).toBeInTheDocument();
    expect(screen.getByText('Últimos resultados')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Equipas' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Equipas' })).toBeInTheDocument();
    expect(screen.getByText('Atlético Neón')).toBeInTheDocument();
  });

  it('permite criar, editar e eliminar uma equipa', async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Equipas' }))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: /Nova equipa/ }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText('Ex.: Atlético Neón'), { target: { value: 'Clube Teste' } });
    fireEvent.change(within(dialog).getByPlaceholderText('NEO'), { target: { value: 'TST' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Guardar equipa/ }));

    expect(await screen.findByText('Clube Teste')).toBeInTheDocument();

    const card = screen.getByText('Clube Teste').closest('section')!;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(within(card).getByRole('button', { name: /Eliminar Clube Teste/ }));
    await waitFor(() => expect(screen.queryByText('Clube Teste')).not.toBeInTheDocument());
  });

  it('preserva jogadores personalizados ao criar uma nova equipa', async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Equipas' }))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: /Nova equipa/ }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText('Ex.: Atlético Neón'), { target: { value: 'Clube Plantel' } });
    fireEvent.change(within(dialog).getByPlaceholderText('NEO'), { target: { value: 'CPL' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Plantel/ }));
    const nameInput = within(dialog).getAllByDisplayValue(/^[A-Z][a-z]+ [A-Z][a-z]+$/)[0]!;
    fireEvent.change(nameInput, { target: { value: 'Estrela Máxima' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Guardar equipa/ }));

    expect(await screen.findByText('Clube Plantel')).toBeInTheDocument();
    const card = screen.getByText('Clube Plantel').closest('section')!;
    fireEvent.click(within(card).getByRole('button', { name: 'Editar' }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.click(within(editDialog).getByRole('button', { name: /Plantel/ }));
    expect(within(editDialog).getByDisplayValue('Estrela Máxima')).toBeInTheDocument();
  });

  it('simula um jogo completo e guarda o resultado', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Simular' }));
    fireEvent.click(await screen.findByRole('button', { name: /Simular ao vivo/ }));

    expect(await screen.findByText('EM DIRETO')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ir ao fim' }));

    expect(await screen.findByText('FIM DE JOGO')).toBeInTheDocument();
    expect(screen.getAllByText(/Homem do Jogo:/).length).toBeGreaterThan(0);
    expect(screen.getByText('Posse (%)')).toBeInTheDocument();
  });

  it('cria uma liga, simula os jogos e atualiza a classificação', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ligas' }));
    fireEvent.click(await screen.findByRole('button', { name: /Nova competição/ }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText('Ex.: Liga Neon 2026'), { target: { value: 'Liga de Teste' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Selecionar todas' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Criar e gerar calendário/ }));

    expect((await screen.findAllByText('Liga de Teste')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Simular tudo/ }));

    await waitFor(() => expect(screen.getByText('CAMPEÃO')).toBeInTheDocument());
    expect(screen.getAllByText('Jornada 1').length).toBeGreaterThan(0);
  });
});
