import React, { useState } from 'react';
import { Diamond, Plus, Trash2, X } from 'lucide-react';
import type { ProgramTemplate, TemplateTask } from '../types/gantt';

interface TemplateEditorModalProps {
  initialTemplate?: ProgramTemplate | null;
  onSave: (template: ProgramTemplate) => void;
  onClose: () => void;
}

export function TemplateEditorModal({
  initialTemplate,
  onSave,
  onClose,
}: TemplateEditorModalProps) {
  const [name, setName] = useState(initialTemplate?.name ?? '');
  const [category, setCategory] = useState(initialTemplate?.category ?? 'Corporativo');
  const [description, setDescription] = useState(initialTemplate?.description ?? '');
  const [phases, setPhases] = useState<string[]>(
    initialTemplate?.phases.length
      ? initialTemplate.phases
      : ['01. Permisos y Diseño', '02. Obra y Especialidades', '03. Terminaciones y Entrega']
  );
  const [tasks, setTasks] = useState<TemplateTask[]>(
    initialTemplate?.tasks.length
      ? initialTemplate.tasks
      : [
          {
            name: 'Aprobación layout',
            phaseIndex: 0,
            startDayOffset: 0,
            durationDays: 4,
            isMilestone: false,
            assignee: 'Arquitectura',
          },
          {
            name: 'Hito: Permiso de obra',
            phaseIndex: 0,
            startDayOffset: 5,
            durationDays: 1,
            isMilestone: true,
            assignee: 'Project Manager',
          },
          {
            name: 'Instalaciones MEP y clima',
            phaseIndex: 1,
            startDayOffset: 6,
            durationDays: 10,
            isMilestone: false,
            assignee: 'MEP',
          },
          {
            name: 'Hito: Entrega final',
            phaseIndex: 2,
            startDayOffset: 20,
            durationDays: 1,
            isMilestone: true,
            assignee: 'Project Manager',
          },
        ]
  );
  const [error, setError] = useState('');

  const handleAddPhase = () => {
    setPhases((prev) => [...prev, `0${prev.length + 1}. Nueva fase`]);
  };

  const handleUpdatePhase = (idx: number, val: string) => {
    setPhases((prev) => prev.map((p, i) => (i === idx ? val : p)));
  };

  const handleRemovePhase = (idx: number) => {
    if (phases.length <= 1) return;
    setPhases((prev) => prev.filter((_, i) => i !== idx));
    setTasks((prev) =>
      prev.map((t) => ({
        ...t,
        phaseIndex: t.phaseIndex === idx ? 0 : t.phaseIndex > idx ? t.phaseIndex - 1 : t.phaseIndex,
      }))
    );
  };

  const handleAddTask = (isMilestone: boolean) => {
    const lastEnd = tasks.reduce(
      (max, t) => Math.max(max, t.startDayOffset + (t.isMilestone ? 1 : t.durationDays)),
      0
    );
    setTasks((prev) => [
      ...prev,
      {
        name: isMilestone ? 'Hito: Nuevo hito clave' : 'Nueva partida',
        phaseIndex: 0,
        startDayOffset: lastEnd,
        durationDays: isMilestone ? 1 : 5,
        isMilestone,
        assignee: 'Project Manager',
      },
    ]);
  };

  const handleUpdateTask = (idx: number, patch: Partial<TemplateTask>) => {
    setTasks((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const handleRemoveTask = (idx: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Ingresa un nombre para la plantilla.');
      return;
    }
    const cleanPhases = phases.map((p) => p.trim()).filter(Boolean);
    if (cleanPhases.length === 0) {
      setError('Debes incluir al menos una fase.');
      return;
    }
    const maxOffset = tasks.reduce(
      (max, t) => Math.max(max, t.startDayOffset + (t.isMilestone ? 1 : t.durationDays)),
      7
    );

    const saved: ProgramTemplate = {
      id:
        initialTemplate && !initialTemplate.isPredefined
          ? initialTemplate.id
          : `tpl-custom-${Date.now()}`,
      name: name.trim(),
      category: category.trim() || 'Personalizada',
      description:
        description.trim() || 'Plantilla personalizada de programa Fit-Out.',
      estimatedWeeks: Math.max(1, Math.ceil(maxOffset / 7)),
      isPredefined: false,
      phases: cleanPhases,
      tasks: tasks.map((t) => ({
        ...t,
        name: t.name.trim() || 'Partida sin nombre',
        durationDays: t.isMilestone ? 1 : Math.max(1, t.durationDays),
      })),
    };
    onSave(saved);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-editor-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="template-editor-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {initialTemplate && !initialTemplate.isPredefined
              ? 'Editar Plantilla Personalizable'
              : 'Crear Plantilla Personalizable'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de plantilla"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="p-2.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nombre de la plantilla *
              </label>
              <input
                id="tpl-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ej. Fit-Out Clínica Dental (450 m²)"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>

            <div>
              <label htmlFor="tpl-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Categoría
              </label>
              <input
                id="tpl-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Corporativo, Salud, Retail..."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tpl-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Descripción breve
            </label>
            <input
              id="tpl-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Alcance estándar y consideraciones clave del programa"
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>

          {/* Phases Builder */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Fases del programa</span>
              <button
                type="button"
                onClick={handleAddPhase}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Agregar fase</span>
              </button>
            </div>
            <div className="space-y-1.5">
              {phases.map((phase, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={phase}
                    onChange={(e) => handleUpdatePhase(idx, e.target.value)}
                    aria-label={`Nombre de fase ${idx + 1}`}
                    className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                  {phases.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePhase(idx)}
                      aria-label={`Quitar fase ${phase}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Tasks & Milestones Builder */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Partidas e Hitos ({tasks.length})
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleAddTask(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                >
                  <Diamond className="w-3 h-3" aria-hidden="true" />
                  <span>+ Hito</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTask(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>+ Partida</span>
                </button>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-700 rounded-md divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((t, idx) => (
                <div key={idx} className="p-2.5 grid grid-cols-12 gap-2 items-center text-xs">
                  <div className="col-span-4">
                    <input
                      type="text"
                      value={t.name}
                      onChange={(e) => handleUpdateTask(idx, { name: e.target.value })}
                      aria-label={`Nombre partida ${idx + 1}`}
                      className="w-full px-2 py-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div className="col-span-3">
                    <select
                      value={t.phaseIndex}
                      onChange={(e) => handleUpdateTask(idx, { phaseIndex: Number(e.target.value) })}
                      aria-label={`Fase de partida ${idx + 1}`}
                      className="w-full px-2 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      {phases.map((ph, pIdx) => (
                        <option key={pIdx} value={pIdx}>
                          {ph}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 flex items-center gap-1">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">Día</span>
                    <input
                      type="number"
                      min={0}
                      value={t.startDayOffset}
                      onChange={(e) =>
                        handleUpdateTask(idx, { startDayOffset: Math.max(0, Number(e.target.value) || 0) })
                      }
                      aria-label={`Día inicio relativo de ${t.name}`}
                      className="w-full px-1.5 py-1 font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div className="col-span-2 flex items-center gap-1">
                    {t.isMilestone ? (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950/60 rounded">
                        Hito
                      </span>
                    ) : (
                      <>
                        <input
                          type="number"
                          min={1}
                          value={t.durationDays}
                          onChange={(e) =>
                            handleUpdateTask(idx, {
                              durationDays: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          aria-label={`Duración en días de ${t.name}`}
                          className="w-full px-1.5 py-1 font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded"
                        />
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">d</span>
                      </>
                    )}
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveTask(idx)}
                      aria-label={`Eliminar ${t.name}`}
                      className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md"
            >
              Guardar plantilla
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
