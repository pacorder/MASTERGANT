import { Copy, Edit3, Layers, Play, Plus, Trash2, Upload } from 'lucide-react';
import type { ProgramTemplate } from '../types/gantt';

interface TemplatesViewProps {
  predefinedTemplates: ProgramTemplate[];
  customTemplates: ProgramTemplate[];
  activeProjectName: string | null;
  onUseTemplate: (template: ProgramTemplate) => void;
  onDuplicateTemplate: (template: ProgramTemplate) => void;
  onEditTemplate: (template: ProgramTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onCreateBlankTemplate: () => void;
  onSaveCurrentProjectAsTemplate: () => void;
  onOpenImportProject: () => void;
}

export function TemplatesView({
  predefinedTemplates,
  customTemplates,
  activeProjectName,
  onUseTemplate,
  onDuplicateTemplate,
  onEditTemplate,
  onDeleteTemplate,
  onCreateBlankTemplate,
  onSaveCurrentProjectAsTemplate,
  onOpenImportProject,
}: TemplatesViewProps) {
  const renderCard = (tpl: ProgramTemplate) => {
    const milestoneCount = tpl.tasks.filter((t) => t.isMilestone).length;
    return (
      <article
        key={tpl.id}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
      >
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-200">{tpl.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{tpl.estimatedWeeks} sem</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{tpl.tasks.length} partidas</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{milestoneCount} hitos</span>
          </div>

          <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {tpl.name}
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {tpl.description}
          </p>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Fases incluidas ({tpl.phases.length})
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-300 truncate">
              {tpl.phases.join(' · ')}
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            {tpl.isPredefined ? (
              <button
                type="button"
                onClick={() => onDuplicateTemplate(tpl)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Personalizar</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onEditTemplate(tpl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(tpl.id)}
                  aria-label={`Eliminar plantilla ${tpl.name}`}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onUseTemplate(tpl)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-950 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-3 h-3" aria-hidden="true" />
            <span>Usar programa</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 lg:p-6 transition-colors">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top Action Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Estandariza tus próximos proyectos Fit-Out
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Inicia un cronograma desde programas base, importa un respaldo Markdown o crea tus propias plantillas reutilizables.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenImportProject}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>Importar proyecto (.md)</span>
            </button>
            {activeProjectName && (
              <button
                type="button"
                onClick={onSaveCurrentProjectAsTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>Guardar "{activeProjectName}" como plantilla</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCreateBlankTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nueva plantilla</span>
            </button>
          </div>
        </div>

        {/* Custom Templates Section */}
        <section aria-labelledby="custom-templates-heading" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="custom-templates-heading" className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tus plantillas personalizables ({customTemplates.length})
            </h2>
          </div>

          {customTemplates.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Aún no has creado plantillas personalizadas.
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Personaliza un programa predefinido, crea uno nuevo desde cero o guarda tu cronograma actual.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {customTemplates.map(renderCard)}
            </div>
          )}
        </section>

        {/* Predefined Templates Section */}
        <section aria-labelledby="predefined-templates-heading" className="space-y-3">
          <h2 id="predefined-templates-heading" className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Programas predefinidos de Real Estate ({predefinedTemplates.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {predefinedTemplates.map(renderCard)}
          </div>
        </section>
      </div>
    </div>
  );
}
