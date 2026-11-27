import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileSpreadsheet, FileText, X } from 'lucide-react';
import type { FitoutProject } from '../types/gantt';
import {
  computePhaseProgress,
  computeProjectSummary,
  computeTaskStatus,
  formatFullDateEs,
  formatShortDateEs,
  generateMarkdownBackup,
  generateMarkdownReport,
  getTaskEndDate,
  STATUS_LABELS_ES,
} from '../utils/ganttMath';
import { exportProjectToPdf } from '../utils/pdfExport';

interface ExportModalProps {
  project: FitoutProject;
  todayIso: string;
  onClose: () => void;
}

export function ExportModal({ project, todayIso, onClose }: ExportModalProps) {
  const [activeTab, setActiveTab] = useState<'backup' | 'markdown' | 'pdf'>('backup');
  const [copied, setCopied] = useState(false);

  const backupMarkdown = useMemo(
    () => generateMarkdownBackup(project),
    [project]
  );

  const reportMarkdown = useMemo(
    () => generateMarkdownReport(project, todayIso),
    [project, todayIso]
  );

  const summary = useMemo(
    () => computeProjectSummary(project, todayIso),
    [project, todayIso]
  );

  const sortedPhases = useMemo(
    () => [...project.phases].sort((a, b) => a.order - b.order),
    [project.phases]
  );

  const activeMarkdownContent = activeTab === 'backup' ? backupMarkdown : reportMarkdown;

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(activeMarkdownContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleDownloadMarkdown = (suffix: 'respaldo' | 'reporte') => {
    const blob = new Blob([activeMarkdownContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = project.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    a.href = url;
    a.download = `${safeName || 'cronograma'}_${suffix}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    exportProjectToPdf(project, todayIso);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 id="export-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Respaldo y Exportación de Reportes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Descarga o copia un respaldo Markdown compatible con Excel, o genera un reporte de estado.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de exportación"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Format Tabs */}
        <div
          role="tablist"
          aria-label="Formato de exportación"
          className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-5 bg-slate-50/70 dark:bg-slate-900/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'backup'}
            onClick={() => {
              setActiveTab('backup');
              setCopied(false);
            }}
            className={`pb-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'backup'
                ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Respaldo / Excel (.md)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'markdown'}
            onClick={() => {
              setActiveTab('markdown');
              setCopied(false);
            }}
            className={`pb-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'markdown'
                ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reporte Markdown (.md)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pdf'}
            onClick={() => {
              setActiveTab('pdf');
              setCopied(false);
            }}
            className={`pb-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'pdf'
                ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>PDF Ejecutivo (.pdf)</span>
          </button>
        </div>

        {/* Preview Area */}
        <div className="flex-1 overflow-y-auto p-5 bg-slate-50 dark:bg-slate-950">
          {activeTab === 'backup' ? (
            <pre
              data-testid="backup-markdown-preview"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre leading-relaxed overflow-x-auto"
            >
              {backupMarkdown}
            </pre>
          ) : activeTab === 'markdown' ? (
            <pre
              data-testid="markdown-preview"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed overflow-x-auto"
            >
              {reportMarkdown}
            </pre>
          ) : (
            <div
              data-testid="pdf-preview"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-6 space-y-5 text-slate-900 dark:text-slate-100 shadow-2xs"
            >
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{project.name}</h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {project.client} · {project.location} · {project.areaSqm.toLocaleString('es-CL')} m²
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Avance Global</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-blue-700 dark:text-blue-400">
                    {summary.overallProgress}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded">
                  <div className="text-slate-500 dark:text-slate-400">Fecha de corte</div>
                  <div className="font-mono font-semibold mt-0.5">{formatFullDateEs(todayIso)}</div>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded">
                  <div className="text-slate-500 dark:text-slate-400">Completadas</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    {summary.completedTasks} / {summary.totalTasks}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded">
                  <div className="text-slate-500 dark:text-slate-400">Hitos cumplidos</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    {summary.milestonesCompleted} / {summary.milestonesTotal}
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded">
                  <div className="text-slate-500 dark:text-slate-400">Término proyectado</div>
                  <div className="font-mono font-semibold mt-0.5">
                    {formatFullDateEs(summary.projectedEndDate)}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {sortedPhases.map((phase) => {
                  const prog = computePhaseProgress(project.tasks, phase.id);
                  const tasks = project.tasks
                    .filter((t) => t.phaseId === phase.id)
                    .sort((a, b) => a.startDate.localeCompare(b.startDate));
                  return (
                    <div key={phase.id} className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                      <div className="bg-slate-100 dark:bg-slate-800 px-3 py-1.5 flex items-center justify-between text-xs font-semibold">
                        <span>{phase.name}</span>
                        <span className="font-mono tabular-nums">{prog}%</span>
                      </div>
                      <table className="w-full text-xs">
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {tasks.map((t) => (
                            <tr key={t.id}>
                              <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200">
                                {t.isMilestone ? `◆ ${t.name}` : t.name}
                              </td>
                              <td className="px-2 py-1.5 text-slate-500 dark:text-slate-400">{t.assignee}</td>
                              <td className="px-2 py-1.5 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {formatShortDateEs(t.startDate)}
                                {!t.isMilestone && ` - ${formatShortDateEs(getTaskEndDate(t))}`}
                              </td>
                              <td className="px-2 py-1.5 font-mono tabular-nums text-right font-semibold">
                                {t.progress}%
                              </td>
                              <td className="px-3 py-1.5 text-right text-slate-600 dark:text-slate-300">
                                {STATUS_LABELS_ES[computeTaskStatus(t, todayIso)]}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeTab === 'backup'
              ? 'Tabla Markdown simple con fechas YYYY-MM-DD para copiar a Excel o reimportar como respaldo.'
              : activeTab === 'markdown'
              ? 'Reporte de estado compatible con Notion, GitHub, Slack y correo.'
              : 'Documento apaisado A4 con barras visuales y línea de corte.'}
          </span>

          <div className="flex items-center gap-2">
            {activeTab === 'pdf' ? (
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Descargar PDF</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar Markdown</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadMarkdown(activeTab === 'backup' ? 'respaldo' : 'reporte')
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeTab === 'backup' ? 'Descargar respaldo .md' : 'Descargar .md'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
