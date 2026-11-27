import React, { useMemo, useState } from 'react';
import { FileUp, Upload, X } from 'lucide-react';
import type { FitoutProject } from '../types/gantt';
import { parseMarkdownBackup } from '../utils/ganttMath';

interface ImportBackupModalProps {
  todayIso: string;
  onImport: (project: FitoutProject) => void;
  onClose: () => void;
}

export function ImportBackupModal({
  todayIso,
  onImport,
  onClose,
}: ImportBackupModalProps) {
  const [markdownText, setMarkdownText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');

  const parsedResult = useMemo(() => {
    if (!markdownText.trim()) return null;
    return parseMarkdownBackup(markdownText, {
      projectId: `proj-imp-${Date.now()}`,
      nowIso: todayIso,
    });
  }, [markdownText, todayIso]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setSubmitError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMarkdownText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmImport = () => {
    if (!markdownText.trim()) {
      setSubmitError('Sube un archivo .md o pega el contenido Markdown del respaldo.');
      return;
    }
    const finalParse = parseMarkdownBackup(markdownText, {
      projectId: `proj-imp-${Date.now()}`,
      nowIso: todayIso,
    });
    if (!finalParse.project) {
      setSubmitError(finalParse.error || 'No se pudo interpretar el respaldo Markdown.');
      return;
    }
    onImport(finalParse.project);
    onClose();
  };

  const previewProject = parsedResult?.project ?? null;
  const previewMilestones = previewProject
    ? previewProject.tasks.filter((t) => t.isMilestone).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 id="import-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Importar Proyecto desde Respaldo (.md)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Carga un archivo Markdown exportado desde CronoFit o pega la tabla Markdown directamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de importación"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* File Upload Drop Input */}
          <div>
            <label
              htmlFor="md-backup-file"
              className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-md cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                  {fileName
                    ? `Archivo cargado: ${fileName}`
                    : 'Seleccionar archivo de respaldo (.md)'}
                </span>
              </div>
              <span className="text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap shrink-0">
                Examinar
              </span>
              <input
                id="md-backup-file"
                type="file"
                accept=".md,.markdown,.txt,text/markdown,text/plain"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          {/* Paste Markdown Textarea */}
          <div>
            <label htmlFor="md-backup-textarea" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Contenido Markdown del respaldo
            </label>
            <textarea
              id="md-backup-textarea"
              rows={8}
              value={markdownText}
              onChange={(e) => {
                setMarkdownText(e.target.value);
                if (submitError) setSubmitError('');
              }}
              placeholder={`# Respaldo CronoFit: Mi Proyecto\n\n- Cliente: Acme\n- Ubicacion: Santiago\n- Superficie_m2: 800\n- Fecha_Inicio: 2026-11-01\n\n| Fase | Partida | Tipo | Inicio | Termino | Duracion_Dias | Avance_% | Responsable | Notas |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n| 01. Especialidades | Electrical: Instalaciones eléctricas | Tarea | 2026-11-01 | 2026-11-05 | 5 | 50 | Ing. Eléctrica | |`}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {/* Validation Error or Live Parsed Preview */}
          {(submitError || parsedResult?.error) && (
            <div
              role="alert"
              className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-md"
            >
              {submitError || parsedResult?.error}
            </div>
          )}

          {previewProject && (
            <div
              data-testid="import-preview-card"
              className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{previewProject.name}</span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                  Listo para importar
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>{previewProject.client}</span>
                <span aria-hidden="true">·</span>
                <span>{previewProject.location}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{previewProject.phases.length} fases</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{previewProject.tasks.length} partidas</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{previewMilestones} hitos</span>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Importar proyecto</span>
          </button>
        </div>
      </div>
    </div>
  );
}
