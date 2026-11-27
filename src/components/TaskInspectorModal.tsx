import { useState } from 'react';
import { Diamond, LocateFixed, Trash2, X } from 'lucide-react';
import type { GanttTask, ProjectPhase } from '../types/gantt';
import {
  clampProgress,
  computeTaskStatus,
  formatFullDateEs,
  getTaskEndDate,
} from '../utils/ganttMath';
import { StatusIndicator } from './StatusBadge';

interface TaskInspectorModalProps {
  task: GanttTask;
  phases: ProjectPhase[];
  todayIso: string;
  onUpdate: (taskId: string, patch: Partial<GanttTask>) => void;
  onDelete: (taskId: string) => void;
  onJumpToDate: (isoDate: string) => void;
  onClose: () => void;
}

export function TaskInspectorModal({
  task,
  phases,
  todayIso,
  onUpdate,
  onDelete,
  onJumpToDate,
  onClose,
}: TaskInspectorModalProps) {
  const [nameError, setNameError] = useState(false);
  const status = computeTaskStatus(task, todayIso);
  const endIso = getTaskEndDate(task);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="inspector-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {task.isMilestone ? 'Detalle de Hito Clave' : 'Detalle de Partida'}
            </h2>
            <div className="mt-1 flex items-center gap-2">
              <StatusIndicator status={status} />
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Término: {formatFullDateEs(endIso)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de detalle"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Name */}
          <div>
            <label htmlFor="task-name-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nombre de partida o hito
            </label>
            <input
              id="task-name-input"
              type="text"
              value={task.name}
              onChange={(e) => {
                const val = e.target.value;
                setNameError(val.trim().length === 0);
                onUpdate(task.id, { name: val });
              }}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {nameError && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">El nombre no puede quedar vacío.</p>
            )}
          </div>

          {/* Type toggle */}
          <div className="flex items-center justify-between py-2.5 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md">
            <div className="flex items-center gap-2">
              <Diamond
                className={`w-4 h-4 ${
                  task.isMilestone ? 'fill-amber-500 text-amber-600 dark:text-amber-400' : 'text-slate-400 dark:text-slate-500'
                }`}
                aria-hidden="true"
              />
              <div>
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100">Hito clave</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Muestra un marcador diamante sin duración extendida
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={task.isMilestone}
              aria-label="Alternar hito clave"
              onClick={() =>
                onUpdate(task.id, {
                  isMilestone: !task.isMilestone,
                  durationDays: !task.isMilestone ? 1 : Math.max(3, task.durationDays),
                })
              }
              className={`w-10 h-5 rounded-full transition-colors p-0.5 ${
                task.isMilestone ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                  task.isMilestone ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Phase & Assignee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-phase-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Fase
              </label>
              <select
                id="task-phase-select"
                value={task.phaseId}
                onChange={(e) => onUpdate(task.id, { phaseId: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-assignee-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Responsable / Contratista
              </label>
              <input
                id="task-assignee-input"
                type="text"
                value={task.assignee}
                onChange={(e) => onUpdate(task.id, { assignee: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Start date & Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-start-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {task.isMilestone ? 'Fecha del hito' : 'Fecha de inicio'}
              </label>
              <input
                id="task-start-input"
                type="date"
                value={task.startDate}
                onChange={(e) => {
                  if (e.target.value) {
                    onUpdate(task.id, { startDate: e.target.value });
                  }
                }}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="task-duration-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Duración (días)
              </label>
              <input
                id="task-duration-input"
                type="number"
                min={1}
                max={180}
                disabled={task.isMilestone}
                value={task.isMilestone ? 1 : task.durationDays}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                  onUpdate(task.id, { durationDays: val });
                }}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md disabled:bg-slate-100 dark:disabled:bg-slate-800/50 disabled:text-slate-400 dark:disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Jump to activity date on Gantt */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70">
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              Ubicación:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatFullDateEs(task.startDate)}
              </strong>
            </span>
            <button
              type="button"
              data-testid="inspector-jump-to-day"
              onClick={() => onJumpToDate(task.startDate)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/50 rounded-md transition-colors shrink-0"
            >
              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ir a este día en el Gantt</span>
            </button>
          </div>

          {/* Real-Time Progress */}
          <div className="p-3.5 border border-slate-200 dark:border-slate-700 rounded-md space-y-3 bg-white dark:bg-slate-800/40">
            <div className="flex items-center justify-between">
              <label htmlFor="inspector-progress-range" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Avance en tiempo real
              </label>
              <span className="font-mono tabular-nums text-sm font-semibold text-blue-700 dark:text-blue-400">
                {task.progress}%
              </span>
            </div>

            <input
              id="inspector-progress-range"
              type="range"
              min={0}
              max={100}
              step={5}
              value={task.progress}
              onChange={(e) => onUpdate(task.id, { progress: clampProgress(Number(e.target.value)) })}
              className="w-full accent-blue-600 dark:accent-blue-500 cursor-pointer"
            />

            <div className="flex items-center gap-1.5">
              {[0, 25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onUpdate(task.id, { progress: pct })}
                  className={`flex-1 py-1 text-xs font-mono tabular-nums rounded border transition-colors ${
                    task.progress === pct
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="task-notes-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notas de terreno / observaciones
            </label>
            <textarea
              id="task-notes-input"
              rows={3}
              value={task.notes ?? ''}
              onChange={(e) => onUpdate(task.id, { notes: e.target.value })}
              placeholder="Ej. Pendiente visto bueno ITO, acceso montacarga confirmado..."
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              onDelete(task.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Eliminar partida</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md transition-colors"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
