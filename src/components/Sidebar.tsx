import { CalendarRange, FolderKanban, Layers, Plus, Trash2, Upload } from 'lucide-react';
import type { FitoutProject } from '../types/gantt';
import { computeProjectSummary } from '../utils/ganttMath';
import { BrandIcon } from './BrandIcon';

export type AppSection = 'gantt' | 'templates';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  projects: FitoutProject[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onOpenImportBackup: () => void;
  onDeleteProject: (projectId: string) => void;
  todayIso: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  projects,
  activeProjectId,
  onSelectProject,
  onOpenNewProject,
  onOpenImportBackup,
  onDeleteProject,
  todayIso,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <aside className="w-56 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full select-none transition-colors">
      {/* Brand Wordmark */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandIcon className="w-7 h-7 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            CronoFit
          </span>
        </div>
        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono shrink-0">Fit-Out PM</span>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Navegación principal" className="px-3 py-4 space-y-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            onSelectSection('gantt');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            activeSection === 'gantt'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CalendarRange className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Carta Gantt</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectSection('templates');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            activeSection === 'templates'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Plantillas y Programas</span>
        </button>
      </nav>

      {/* Active Projects List */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="flex items-center justify-between px-2 mb-2.5">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
            Proyectos activos
          </h2>
          <button
            type="button"
            onClick={onOpenNewProject}
            aria-label="Crear nuevo proyecto"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 px-1.5 py-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nuevo</span>
          </button>
        </div>

        <ul className="space-y-1">
          {projects.map((proj) => {
            const summary = computeProjectSummary(proj, todayIso);
            const isSelected = proj.id === activeProjectId && activeSection === 'gantt';
            return (
              <li key={proj.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    onSelectProject(proj.id);
                    onSelectSection('gantt');
                    onCloseMobile();
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-md transition-colors pr-8 ${
                    isSelected
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FolderKanban
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium truncate">{proj.name}</span>
                  </div>
                  <div className="mt-1 pl-5.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate max-w-[125px]">{proj.client}</span>
                    <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                      {summary.overallProgress}%
                    </span>
                  </div>
                </button>

                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={`Eliminar proyecto ${proj.name}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute right-1.5 p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={() => {
            onOpenNewProject();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Nuevo proyecto fit-out</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenImportBackup();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Importar proyecto (.md)</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full">{content}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
