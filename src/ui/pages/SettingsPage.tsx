import { useRef, useState } from 'react';
import { Database, Download, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import type { AppController } from '../../app/useAppData';
import { Button, Card } from '../components/Primitives';

export function SettingsPage({ controller }: { controller: AppController }) {
  const { data, actions } = controller;
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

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
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-black text-white sm:text-3xl">Definições</h1>
        <p className="mt-1 text-sm text-muted">Backup local, restauro e informação da aplicação.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-2">
            <Database size={19} className="text-neon" />
            <h2 className="text-base font-bold text-white">Armazenamento local</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Todas as equipas, competições, calendários e resultados ficam guardados neste dispositivo em IndexedDB.
            Não é necessária conta nem ligação à internet.
          </p>
          <div className="grid grid-cols-2 gap-3 text-center">
            {[
              ['Equipas', data.teams.length],
              ['Competições', data.competitions.length],
              ['Jogos', data.matches.length],
              ['Jornadas', data.fixtures.length],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-line bg-ink/45 p-3">
                <div className="text-xl font-black tabular-nums text-neon">{value}</div>
                <div className="text-[11px] text-muted">{label}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck size={19} className="text-neon" />
            <h2 className="text-base font-bold text-white">Backup e restauro</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Exporta um ficheiro JSON com todos os dados para transferir ou preservar. Importar substitui os dados atuais.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={download} disabled={busy}>
              <Download size={16} /> Exportar backup
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload size={16} /> Importar backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => void upload(event.target.files?.[0])}
              aria-label="Ficheiro de backup"
            />
          </div>
          <div className="border-t border-line pt-4">
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm('Repor dados iniciais? Equipas, competições e jogos atuais serão apagados.')) {
                  void actions.resetData();
                }
              }}
            >
              <RotateCcw size={15} /> Repor dados iniciais
            </Button>
          </div>
        </Card>
      </div>

      <Card className="p-5 text-xs leading-relaxed text-muted">
        <strong className="text-slate-200">FutebolLab</strong> · React + TypeScript + Vite + Tailwind CSS + Lucide Icons.
        Motor de simulação independente da interface, com probabilidades por minuto, xG, cartões, penáltis, lesões,
        substituições e tempo adicional. Sem credenciais, sem telemetria e sem custos.
      </Card>
    </div>
  );
}
