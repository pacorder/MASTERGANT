import React, { useState } from 'react';
import { Diamond, X } from 'lucide-react';
import type { ProjectPhase } from '../types/gantt';

interface NewTaskModalProps {
  phases: ProjectPhase[];
  defaultPhaseId?: string;
  defaultIsMilestone?: boolean;
  defaultStartDate: string;
  onCreate: (data: {
    name: string;
    phaseId: string;
    startDate: string;
    durationDays: number;
    isMilestone: boolean;
    assignee: string;
    notes: string;
  }) => void;
  onClose: () => void;
}

export function NewTaskModal({
  phases,
  defaultPhaseId,
  defaultIsMilestone = false,
  defaultStartDate,
  onCreate,
  onClose,
}: NewTaskModalProps) {
  const [name, setName] = useState('');
  const [phaseId, setPhaseId] = useState(defaultPhaseId || phases[0]?.id || '');
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [durationDays, setDurationDays] = useState(defaultIsMilestone ? 1 : 5);
  const [isMilestone, setIsMilestone] = useState(defaultIsMilestone);
  const [assignee, setAssignee] = useState('Project Manager');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Ingresa un nombre para la partida o hito.');
      return;
    }
    if (!phaseId) {
      setError('Selecciona una fase.');
      return;
    }
    onCreate({
      name: name.trim(),
      phaseId,
      startDate,
      durationDays: isMilestone ? 1 : Math.max(1, durationDays),
      isMilestone,
      assignee: assignee.trim() || 'Por asignar',
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="new-task-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {isMilestone ? 'Nuevo Hito Clave' : 'Nueva Partida de Fit-Out'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="new-task-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nombre *
            </label>
            <input
              id="new-task-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                isMilestone
                  ? 'Ej. Hito: Recepción Municipal / Tapado MEP'
                  : 'Ej. Instalación cielo modular acústico'
              }
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMilestone(false)}
              className={`flex-1 py-2 text-xs font-medium rounded-md border transition-colors ${
                !isMilestone
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              Tarea cronológica
            </button>
            <button
              type="button"
              onClick={() => setIsMilestone(true)}
              className={`flex-1 py-2 text-xs font-medium rounded-md border inline-flex items-center justify-center gap-1.5 transition-colors ${
                isMilestone
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Diamond className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hito clave</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-task-phase" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Fase
              </label>
              <select
                id="new-task-phase"
                value={phaseId}
                onChange={(e) => setPhaseId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-task-assignee" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Responsable
              </label>
              <input
                id="new-task-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-task-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isMilestone ? 'Fecha del hito' : 'Fecha de inicio'}
              </label>
              <input
                id="new-task-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>

            <div>
              <label htmlFor="new-task-duration" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Duración (días)
              </label>
              <input
                id="new-task-duration"
                type="number"
                min={1}
                max={180}
                disabled={isMilestone}
                value={isMilestone ? 1 : durationDays}
                onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md disabled:bg-slate-100 dark:disabled:bg-slate-800/50 disabled:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="new-task-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notas (opcional)
            </label>
            <input
              id="new-task-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Condiciones de borde o entregable asociado"
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Agregar al cronograma
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
