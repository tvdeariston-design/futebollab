import { useRef, useState } from 'react';
import { Database, Download, HardDrive, RotateCcw, ShieldCheck, Tv, Upload } from 'lucide-react';
import type { AppController } from '../../app/useAppData';
import { Button, Card, Badge } from '../components/Primitives';

export function SettingsPage({ controller }: { controller: AppController }) {
  const { data, actions } = controller;
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const tvFavCount = typeof window !== 'undefined' ? (() => { try { const v = JSON.parse(localStorage.getItem('futebollab-tv-favorites') || '[]'); return Array.isArray(v) ? v.length : 0; } catch { return 0; } })() : 0;
  const tvLast = typeof window !== 'undefined' ? localStorage.getItem('futebollab-tv-last-channel') : null;

  const download = async () => {
    setBusy(true);
    try {
      const json = await actions.exportBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `futebollab-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      controller.notify('Backup exportado.');
    } catch (cause) {
      controller.notify(cause instanceof Error ? cause.message : 'Falha ao exportar.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      await actions.importBackup(await file.text());
    } catch (cause) {
      controller.notify(cause instanceof Error ? cause.message : 'Falha ao importar.', 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-6 sm:p-7">
        <div className="pointer-events-none absolute right-0 top-0 h-52 w-52 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative">
          <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00d4ff]">Controlo do sistema</div>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Definições <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">& Integridade</span></h1>
          <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Gestão local de dados, backup, integridade e estado dos módulos. Tudo permanece no teu dispositivo.</p>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Database size={18} className="text-[#00ff9d]" />
            <h2 className="text-lg font-bold text-white">Armazenamento local</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#8A97A6]">
            Equipas, competições, calendários, resultados, previsões e boletins ficam guardados localmente (IndexedDB/LocalStorage). Não é necessária conta.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Equipas', value: data.teams.length, color: '#00ff9d' },
              { label: 'Competições', value: data.competitions.length, color: '#00d4ff' },
              { label: 'Jogos', value: data.matches.length, color: '#c7a6ff' },
              { label: 'Jornadas', value: data.fixtures.length, color: '#FFC85A' },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/8 bg-black/20 p-4">
                <div className="text-2xl font-black tabular-nums" style={{ color: item.color }}>{item.value}</div>
                <div className="mt-1 text-[11px] text-[#8A97A6]">{item.label}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#00d4ff]" />
            <h2 className="text-lg font-bold text-white">Estado do sistema</h2>
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-3">
              <div><div className="text-sm font-medium text-white">Dados ESPN</div><div className="text-[11px] text-[#708195]">Fonte de jogos reais e classificação</div></div>
              <Badge tone="blue">Ativo quando disponível</Badge>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-3">
              <div><div className="text-sm font-medium text-white">Motor estatístico</div><div className="text-[11px] text-[#708195]">Poisson / Dixon-Coles local</div></div>
              <Badge tone="neon">Operacional</Badge>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-3">
              <div className="flex items-center gap-2"><Tv size={15} className="text-[#8A97A6]" /><div><div className="text-sm font-medium text-white">Módulo TV</div><div className="text-[11px] text-[#708195]">Canais de futebol PT/BR · {tvFavCount} favoritos locais</div></div></div>
              <Badge tone={tvLast ? 'neon' : 'neutral'}>{tvLast ? 'Pronto' : 'Sem último canal'}</Badge>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <HardDrive size={18} className="text-[#00ff9d]" />
            <h2 className="text-lg font-bold text-white">Backup e restauro</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#8A97A6]">Exporta um ficheiro JSON com os dados locais para preservar ou transferir. Importar substitui os dados atuais.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={download} disabled={busy}><Download size={16} /> Exportar backup</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}><Upload size={16} /> Importar backup</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} aria-label="Ficheiro de backup" />
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <RotateCcw size={18} className="text-amber-300" />
            <h2 className="text-lg font-bold text-white">Reposição local</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#8A97A6]">Repõe os dados iniciais do simulador local. As previsões/boletins guardados e dados da TV não devem ser apagados por esta ação.</p>
          <div className="mt-5">
            <Button variant="danger" onClick={() => { if (window.confirm('Repor dados iniciais? Equipas, competições e jogos locais serão repostos.')) { void actions.resetData(); } }}>
              <RotateCcw size={15} /> Repor dados iniciais
            </Button>
          </div>
        </Card>
      </div>

      <Card className="p-5 text-xs leading-relaxed text-[#8A97A6]">
        <strong className="text-slate-200">FUTEBOLLAB 5.0</strong> · Plataforma de inteligência futebolística. Dados reais ESPN quando disponíveis, motor Poisson/Dixon-Coles local, armazenamento local, sem custos obrigatórios.
      </Card>
    </div>
  );
}
