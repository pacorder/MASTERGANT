import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ProgramTemplate } from '../types/gantt';

interface NewProjectModalProps {
  templates: ProgramTemplate[];
  defaultTemplateId?: string;
  todayIso: string;
  onCreate: (data: {
    template: ProgramTemplate;
    name: string;
    client: string;
    location: string;
    areaSqm: number;
    startDate: string;
  }) => void;
  onClose: () => void;
}

export function NewProjectModal({
  templates,
  defaultTemplateId,
  todayIso,
  onCreate,
  onClose,
}: NewProjectModalProps) {
  const [templateId, setTemplateId] = useState(defaultTemplateId || templates[0]?.id || '');
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [location, setLocation] = useState('');
  const [areaSqm, setAreaSqm] = useState(650);
  const [startDate, setStartDate] = useState(todayIso);
  const [error, setError] = useState('');

  const selectedTemplate = templates.find((t) => t.id === templateId) ?? templates[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Ingresa un nombre para el proyecto.');
      return;
    }
    if (!selectedTemplate) {
      setError('Selecciona un programa base.');
      return;
    }
    onCreate({
      template: selectedTemplate,
      name: name.trim(),
      client: client.trim() || 'Cliente Corporativo',
      location: location.trim() || 'Por definir',
      areaSqm: Math.max(10, Number(areaSqm) || 100),
      startDate,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="new-project-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Nuevo Proyecto Fit-Out
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de nuevo proyecto"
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
            <label htmlFor="np-template" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Programa base / Plantilla
            </label>
            <select
              id="np-template"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.estimatedWeeks} sem · {t.tasks.length} partidas)
                </option>
              ))}
            </select>
            {selectedTemplate && (
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {selectedTemplate.description}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="np-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nombre del proyecto *
            </label>
            <input
              id="np-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ej. Edificio Titanium · Piso 9"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="np-client" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cliente / Arrendatario
              </label>
              <input
                id="np-client"
                type="text"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Ej. Fintech Global"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="np-location" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Ubicación
              </label>
              <input
                id="np-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ej. Las Condes, Santiago"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="np-area" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Superficie (m²)
              </label>
              <input
                id="np-area"
                type="number"
                min={10}
                value={areaSqm}
                onChange={(e) => setAreaSqm(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="np-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Fecha de inicio
              </label>
              <input
                id="np-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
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
              className="px-4 py-2 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md"
            >
              Crear cronograma
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
